import { Maximize2, Minus, Plus } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/Button'
import type { GeoPoint } from '@/domain/routing'
import { useT } from '@/lib/i18n'
import { baseStyle, emptyStyle, goongMapTilesKey } from './map-style'
import { LngLatBounds, MapLibreMap, Marker, type GeoJSONSource } from './maplibre-runtime'
import { routeExtent, routeLine, routePins, staticExtent, viewExtent, type RouteMapData, type RouteMapPin } from './route-map-model'
import { DepotMarker, StopMarker, VehicleMarker } from './RouteMapMarker'
import { placeVehicleTag } from './vehicle-tag'

const ROUTE = 'route-line'
/** Lề canh khung nhìn: hai bên và phía dưới rộng hơn để nhãn dưới mốc xe (mã chuyến, nguồn vị trí) không bị mép bản đồ cắt. */
const FIT = { padding: { top: 48, bottom: 64, left: 80, right: 80 }, maxZoom: 14, animate: false } as const
/** Bản đồ hẹp (điện thoại): nhãn xe tự dời vào trong nên lề trái chỉ cần đủ chỗ cho mốc; lề phải vẫn tránh cột nút. */
const NARROW_WIDTH = 512
const NARROW_FIT = { ...FIT, padding: { ...FIT.padding, left: 40 } } as const
/** Tâm lúc dựng, trước khi canh theo dữ liệu: giữa vùng TP. Hồ Chí Minh – Đồng Nai – Bình Dương. */
const FALLBACK_CENTER: [number, number] = [106.8, 10.9]

/** Mốc đang gắn trên bản đồ: phần tử DOM là đích portal của React, `Marker` giữ nó đúng toạ độ. */
type Mounted = { pin: RouteMapPin; element: HTMLElement; marker: Marker }

/** Nội dung mốc không đổi (cùng loại, số, nhãn): chỉ cần dời chỗ. */
const sameLook = (a: RouteMapPin, b: RouteMapPin) => a.kind === b.kind && a.number === b.number && a.tag === b.tag && a.heading === b.heading

const lngLat = (point: GeoPoint): [number, number] => [point.lng, point.lat]
const token = (element: Element, name: string) => getComputedStyle(element).getPropertyValue(name).trim()

function drawLine(map: MapLibreMap, line: readonly GeoPoint[], color: string) {
  const data = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: line.map(lngLat) } }
  const source = map.getSource<GeoJSONSource>(ROUTE)
  if (source) {
    source.setData(data)
    return
  }
  map.addSource(ROUTE, { type: 'geojson', data })
  map.addLayer({ id: ROUTE, type: 'line', source: ROUTE, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': 3 } })
}

function fit(map: MapLibreMap, extent: readonly GeoPoint[]) {
  const [first] = extent
  if (!first) return
  map.fitBounds(extent.reduce((bounds, point) => bounds.extend(lngLat(point)), new LngLatBounds(lngLat(first), lngLat(first))), map.getContainer().clientWidth < NARROW_WIDTH ? NARROW_FIT : FIT)
}

function placeTags(map: MapLibreMap, mounted: ReadonlyMap<string, Mounted>) {
  const { clientWidth: width, clientHeight: height } = map.getContainer()
  for (const { pin, element, marker } of mounted.values()) {
    if (pin.tag) placeVehicleTag(element, map.project(marker.getLngLat()), { width, height })
  }
}

/**
 * Bản đồ MapLibre của `RouteMap` (FE-4b-07) — file duy nhất chạy `maplibre-gl`, chỉ tải khi có WebGL. Đường tuyến là một lớp
 * GeoJSON; mốc là phần tử DOM do React vẽ qua portal (token và màu điểm giao của app, không dùng sprite hay font của style nền).
 * Mốc giữ theo khoá (FE-6-10): xe chạy chỉ dời mốc của nó (`setLngLat`), mốc kho và điểm giao không bị gỡ rồi gắn lại, React không
 * vẽ lại portal nào.
 * Không xoay, không nghiêng: bắc luôn ở trên. Lăn chuột chỉ phóng to khi giữ Ctrl / ⌘ để trang vẫn cuộn được qua bản đồ.
 * Nút Maximize2: có `onExpand` thì mở bản đồ lớn (modal của `RouteMap`); không có thì canh khung nhìn toàn tuyến (`fit`).
 */
export default function RouteMapCanvas({
  data,
  followVehicle = false,
  onUnavailable,
  onExpand,
}: {
  data: RouteMapData
  /** Canh khung theo tuyến và xe của chuyến đang chọn (kho, điểm giao, GPS). */
  followVehicle?: boolean
  onUnavailable: () => void
  /** Có thì nút Maximize2 mở modal phóng lớn; không thì canh toàn tuyến. */
  onExpand?: () => void
}) {
  const t = useT()
  const hintId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const styleReadyRef = useRef(false)
  const dataRef = useRef(data)

  const mountedRef = useRef(new Map<string, Mounted>())
  /** Mốc React đang vẽ; chỉ đổi khi có mốc thêm, bớt hoặc đổi nội dung — không đổi khi mốc dời chỗ. */
  const [portals, setPortals] = useState<readonly Mounted[]>([])
  /** Canh lại khi tuyến đổi, hoặc khi GPS chuyến chọn xuất hiện / mất — không theo từng mét xe chạy. */
  const extentKey = JSON.stringify({
    line: staticExtent(data).map(lngLat),
    vehicle: followVehicle && data.vehicle ? 1 : 0,
  })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const background = token(container, '--n-100')
    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container,
        style: baseStyle(goongMapTilesKey(), background),
        center: FALLBACK_CENTER,
        zoom: 9,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        cooperativeGestures: true,
        attributionControl: { compact: true },
        locale: {
          'Map.Title': t('map.canvas'),
          'AttributionControl.ToggleAttribution': t('map.attribution'),
          'CooperativeGesturesHandler.WindowsHelpText': t('map.gestures.ctrl'),
          'CooperativeGesturesHandler.MacHelpText': t('map.gestures.command'),
          'CooperativeGesturesHandler.MobileHelpText': t('map.gestures.touch'),
        },
      })
    } catch {
      // WebGL bị chặn hoặc không tạo được context: RouteMap vẽ sơ đồ SVG thay thế.
      onUnavailable()
      return
    }
    map.touchZoomRotate.disableRotation()
    map.keyboard.disableRotation()
    mapRef.current = map

    map.on('style.load', () => {
      styleReadyRef.current = true
      drawLine(map, routeLine(dataRef.current), token(container, '--primary'))
    })
    // Style nền không tải được (khoá sai, mất mạng): về nền trống, lớp dữ liệu vẫn vẽ.
    map.on('error', () => {
      if (!styleReadyRef.current && goongMapTilesKey()) map.setStyle(emptyStyle(background))
    })
    const mounted = mountedRef.current
    map.on('move', () => placeTags(map, mounted))
    const resize = new ResizeObserver(() => map.resize())
    resize.observe(container)

    return () => {
      resize.disconnect()
      styleReadyRef.current = false
      mapRef.current = null
      mounted.clear()
      map.remove()
    }
    // Bản đồ dựng một lần; `RouteMap` gắn `key` theo ngôn ngữ nên đổi ngôn ngữ là dựng lại với chuỗi mới.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    dataRef.current = data
    const map = mapRef.current
    const container = containerRef.current
    if (!map || !container) return
    if (styleReadyRef.current) drawLine(map, routeLine(data), token(container, '--primary'))
    const mounted = mountedRef.current
    const pins = routePins(data)
    const wanted = new Set(pins.map((pin) => pin.key))
    let changed = false
    for (const [key, item] of mounted) {
      if (wanted.has(key)) continue
      item.marker.remove()
      mounted.delete(key)
      changed = true
    }
    for (const pin of pins) {
      const current = mounted.get(pin.key)
      if (current) {
        current.marker.setLngLat(lngLat(pin.point))
        if (sameLook(current.pin, pin)) continue
        mounted.set(pin.key, { ...current, pin })
      } else {
        const element = document.createElement('div')
        element.setAttribute('aria-hidden', 'true')
        mounted.set(pin.key, { pin, element, marker: new Marker({ element }).setLngLat(lngLat(pin.point)).addTo(map) })
      }
      changed = true
    }
    if (changed) setPortals([...mounted.values()])
  }, [data])

  // Sau khi React vẽ xong nhãn (mốc mới, nhãn mới) hoặc xe vừa dời chỗ: nhãn xe phải nằm trọn trong bản đồ.
  useEffect(() => {
    if (mapRef.current) placeTags(mapRef.current, mountedRef.current)
  }, [data, portals])

  useEffect(() => {
    if (mapRef.current) fit(mapRef.current, viewExtent(dataRef.current, followVehicle))
  }, [extentKey, followVehicle])

  // Khung ngoài của `RouteMap` đã mang tên bản đồ; canvas (MapLibre tự đặt role="region") chỉ nói nó là phần điều khiển được.
  useEffect(() => {
    mapRef.current?.getCanvas().setAttribute('aria-describedby', hintId)
  }, [hintId])

  return (
    <>
      {/* MapLibre đặt `position: relative` lên khung của nó, nên lớp phủ kín vùng là phần tử bọc ngoài. */}
      <div className="@container/map absolute inset-0">
        <div ref={containerRef} data-route-map className="size-full" style={{ fontFamily: 'inherit' }} />
      </div>
      <p id={hintId} className="sr-only">{t('map.keyboardHint')}</p>
      <div className="pointer-events-none absolute top-3 right-3 flex flex-col gap-1.5">
        {([
          ['zoomIn', Plus, () => mapRef.current?.zoomIn()] as const,
          ['zoomOut', Minus, () => mapRef.current?.zoomOut()] as const,
          onExpand
            ? (['expand', Maximize2, onExpand] as const)
            : (['fit', Maximize2, () => mapRef.current && fit(mapRef.current, routeExtent(dataRef.current))] as const),
        ]).map(([key, Icon, onClick]) => (
          <Button
            key={key}
            type="button"
            variant="secondary"
            size="icon"
            className="pointer-events-auto pointer-coarse:size-12"
            aria-label={t(`map.${key}`)}
            title={t(`map.${key}`)}
            onClick={onClick}
          >
            <Icon strokeWidth={1.75} />
          </Button>
        ))}
      </div>
      {portals.map(({ pin, element }) =>
        createPortal(
          pin.kind === 'stop' ? <StopMarker number={pin.number ?? 0} /> : pin.kind === 'depot' ? <DepotMarker /> : <VehicleMarker tag={pin.tag} muted={pin.kind === 'other'} heading={pin.heading} />,
          element,
          pin.key,
        ),
      )}
    </>
  )
}
