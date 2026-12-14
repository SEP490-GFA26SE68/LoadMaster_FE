import { useEffect, useRef } from 'react'
import { useT } from '@/lib/i18n'
import { stopColor, stopForeground } from '@/lib/stops'
import type { Coordinates } from './coordinates'
import { GOONG_STYLE_URL } from './map-style'
import { LngLatBounds, MapLibreMap, Marker, NavigationControl } from './maplibre-runtime'
import { cn } from '@/lib/utils'

/** Tâm khi chưa có toạ độ: giữa vùng TP. Hồ Chí Minh – Đồng Nai – Bình Dương, như `RouteMapCanvas`. */
const FALLBACK_CENTER: [number, number] = [106.8, 10.9]

export type CoordinateMapPoint = Coordinates & { number: number; index: number; selected?: boolean; label?: string }

/**
 * Bản đồ bấm chọn toạ độ của `CoordinatePicker` (FE-4b-03, D-72) — chỉ dựng khi có khoá map tiles của Goong **và** có WebGL; không có
 * thì ô chọn toạ độ chỉ còn danh sách địa danh và hai ô gõ. Bấm lên bản đồ là chọn điểm đó; mốc đứng ở toạ độ đang có. Không xoay,
 * không nghiêng; lăn chuột chỉ phóng khi giữ Ctrl / ⌘. Bàn phím không bấm được lên bản đồ: lối tương đương là danh sách và hai ô gõ.
 */
export default function CoordinatePickerMap({
  apiKey,
  value,
  points,
  onPick,
  onSelectPoint,
  onUnavailable,
  heightClassName = 'h-44 sm:h-52',
}: {
  apiKey: string
  value?: Coordinates | null
  /** Nhiều mốc đánh số: form Excel. Không truyền thì bản đồ một mốc theo `value`. */
  points?: readonly CoordinateMapPoint[]
  onPick: (point: Coordinates) => void
  onSelectPoint?: (index: number) => void
  onUnavailable: () => void
  heightClassName?: string
}) {
  const t = useT()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markerRef = useRef<Marker | null>(null)
  const pointMarkersRef = useRef<Marker[]>([])
  const onPickRef = useRef(onPick)
  const onSelectPointRef = useRef(onSelectPoint)
  const initialRef = useRef(value ?? points?.[0] ?? null)

  useEffect(() => {
    onPickRef.current = onPick
  }, [onPick])

  useEffect(() => {
    onSelectPointRef.current = onSelectPoint
  }, [onSelectPoint])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const start = initialRef.current
    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container,
        style: `${GOONG_STYLE_URL}?api_key=${encodeURIComponent(apiKey)}`,
        center: start ? [start.lng, start.lat] : FALLBACK_CENTER,
        zoom: start ? 12 : 8,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        cooperativeGestures: true,
        attributionControl: { compact: true },
        locale: {
          'Map.Title': t('map.picker.map'),
          'NavigationControl.ZoomIn': t('map.zoomIn'),
          'NavigationControl.ZoomOut': t('map.zoomOut'),
          'AttributionControl.ToggleAttribution': t('map.attribution'),
          'CooperativeGesturesHandler.WindowsHelpText': t('map.gestures.ctrl'),
          'CooperativeGesturesHandler.MacHelpText': t('map.gestures.command'),
          'CooperativeGesturesHandler.MobileHelpText': t('map.gestures.touch'),
        },
      })
    } catch {
      onUnavailable()
      return
    }
    map.touchZoomRotate.disableRotation()
    map.keyboard.disableRotation()
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    map.getCanvas().style.cursor = 'crosshair'
    map.on('click', (event) => onPickRef.current({ lat: Number(event.lngLat.lat.toFixed(5)), lng: Number(event.lngLat.lng.toFixed(5)) }))
    mapRef.current = map
    const resize = new ResizeObserver(() => map.resize())
    resize.observe(container)
    return () => {
      resize.disconnect()
      markerRef.current = null
      for (const marker of pointMarkersRef.current) marker.remove()
      pointMarkersRef.current = []
      mapRef.current = null
      map.remove()
    }
    // Bản đồ dựng một lần; `CoordinatePicker` gắn `key` theo ngôn ngữ nên đổi ngôn ngữ là dựng lại với chuỗi mới.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const lat = value?.lat
  const lng = value?.lng
  const pointsKey = JSON.stringify(points ?? null)
  const pointsRef = useRef(points)
  pointsRef.current = points
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const nextPoints = pointsRef.current
    if (nextPoints) {
      markerRef.current?.remove()
      markerRef.current = null
      for (const marker of pointMarkersRef.current) marker.remove()
      pointMarkersRef.current = nextPoints.map((point) => {
        const element = document.createElement('button')
        element.type = 'button'
        element.textContent = String(point.number)
        element.title = point.label ?? String(point.number)
        element.setAttribute('aria-label', point.label ?? String(point.number))
        element.className = `grid size-7 place-items-center rounded-full border-2 border-bg font-mono text-caption font-semibold tabular-nums shadow-e1 ${point.selected ? 'ring-2 ring-primary ring-offset-2' : ''}`
        element.style.background = stopColor(point.number)
        element.style.color = stopForeground(point.number)
        element.addEventListener('click', (event) => {
          event.stopPropagation()
          onSelectPointRef.current?.(point.index)
        })
        return new Marker({ element }).setLngLat([point.lng, point.lat]).addTo(map)
      })
      const [first] = nextPoints
      if (first && nextPoints.length >= 2) {
        const bounds = nextPoints.reduce(
          (next, point) => next.extend([point.lng, point.lat]),
          new LngLatBounds([first.lng, first.lat], [first.lng, first.lat]),
        )
        map.fitBounds(bounds, { padding: 48, maxZoom: 14, duration: 300 })
      } else if (first && !map.getBounds().contains([first.lng, first.lat])) {
        map.easeTo({ center: [first.lng, first.lat], zoom: 12 })
      }
      return
    }
    for (const marker of pointMarkersRef.current) marker.remove()
    pointMarkersRef.current = []
    if (lat === undefined || lng === undefined) {
      markerRef.current?.remove()
      markerRef.current = null
      return
    }
    // Mốc mặc định của MapLibre, tô bằng token thương hiệu thay màu xanh có sẵn của thư viện
    markerRef.current ??= new Marker({ color: getComputedStyle(map.getContainer()).getPropertyValue('--primary').trim() }).setLngLat([lng, lat]).addTo(map)
    markerRef.current.setLngLat([lng, lat])
    // Toạ độ đến từ danh sách hoặc ô gõ có thể nằm ngoài khung nhìn: đưa bản đồ về đó
    if (!map.getBounds().contains([lng, lat])) map.easeTo({ center: [lng, lat] })
  }, [lat, lng, pointsKey])

  return (
  <div
    className={cn(
      'relative min-w-0 overflow-hidden rounded-md border border-border bg-n-100',
      heightClassName,
    )}
  >
    <div className="absolute inset-0">
      <div
        ref={containerRef}
        data-coordinate-map
        className="size-full"
        style={{ fontFamily: 'inherit' }}
      />
    </div>
  </div>
)
}
