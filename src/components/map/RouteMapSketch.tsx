import { useLayoutEffect, useRef, useState } from 'react'
import type { GeoPoint } from '@/domain/routing'
import { stopColor, stopForeground } from '@/lib/stops'
import { cn } from '@/lib/utils'
import { projectToSketch, routeExtent, routeLine, type RouteMapData, type SketchPoint } from './route-map-model'
import { TAG_GAP, tagPlacement } from './vehicle-tag'

/** Khung khi chưa đo được chỗ vẽ (jsdom, lần vẽ đầu). */
const DEFAULT_FRAME = { width: 640, height: 320 } as const
const PADDING = 36

/** Cỡ mốc theo bề rộng bản đồ; hẹp hơn 512 px (điện thoại) thì mốc to hơn, số 16 px — như `RouteMapMarker` trên bản đồ thật. */
const WIDE_LOOK = { radius: 13, number: 'text-caption', tag: 'text-micro', tagSize: 11 } as const
const NARROW_LOOK = { radius: 16, number: 'text-body-lg', tag: 'text-body', tagSize: 14 } as const
const NARROW_WIDTH = 512
/** Hình vẽ tay trong mốc (mái kho, mũi xe) vẽ theo bán kính này rồi phóng theo mốc. */
const DRAWN_RADIUS = 13
/** Góc trên phải mà nút phóng lớn của `RouteMap` chiếm: 48 px cách mép 12 px. */
const EXPAND_CORNER = 60

type Look = typeof WIDE_LOOK | typeof NARROW_LOOK
type Frame = { readonly width: number; readonly height: number }

/** Vẽ đúng số px của khung (không co cả hình theo khung), nên mốc và chữ giữ cỡ đọc được ở mọi bề rộng. */
function useFrame() {
  const ref = useRef<HTMLDivElement>(null)
  const [frame, setFrame] = useState<Frame>(DEFAULT_FRAME)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element
      if (width > 0 && height > 0) setFrame((last) => (last.width === width && last.height === height ? last : { width, height }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, frame] as const
}

/**
 * Sơ đồ tuyến SVG thay bản đồ khi không có WebGL (jsdom, trình duyệt tắt WebGL) và lúc đang tải chunk bản đồ — như
 * `VehiclePreview` làm với khung 3D (AGENTS mục 7): cùng dữ liệu, cùng hình mốc (kho ô vuông, điểm giao hình tròn màu điểm giao kèm
 * số, xe vòng viền), đúng vị trí tương đối theo toạ độ, không nền địa lý. Chỉ là hình: tên điểm nằm ở danh sách `sr-only` của `RouteMap`.
 */
export function RouteMapSketch({ data }: { data: RouteMapData }) {
  const [ref, frame] = useFrame()
  const look = frame.width < NARROW_WIDTH ? NARROW_LOOK : WIDE_LOOK
  const { radius } = look
  const drawn = `scale(${radius / DRAWN_RADIUS})`
  const extent = routeExtent(data)
  const place = (points: readonly GeoPoint[], top: number) =>
    projectToSketch(points, { ...frame, height: frame.height - top, padding: PADDING }, extent).map(({ x, y }) => ({ x, y: y + top }))
  // Có điểm rơi vào dưới nút phóng lớn thì hạ cả hình xuống dưới nút; không thì hình dùng trọn khung.
  const corner = EXPAND_CORNER + radius
  const covered = place(extent, 0).some((point) => point.x > frame.width - corner && point.y < corner)
  const top = covered ? Math.min(corner - PADDING, frame.height / 4) : 0
  const project = (points: readonly GeoPoint[]) => place(points, top)
  const line = project(routeLine(data))
  const stops = project(data.stops)
  const [depot] = data.depot ? project([data.depot]) : []
  const [vehicle] = data.vehicle ? project([data.vehicle]) : []
  const others = project(data.others ?? [])
  const at = (point: SketchPoint) => `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`

  return (
    <div ref={ref} className="size-full">
      <svg aria-hidden data-route-sketch viewBox={`0 0 ${frame.width} ${frame.height}`} className="block size-full">
        {line.length > 1 ? (
          <polyline
            data-route-line
            points={line.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ')}
            fill="none"
            stroke="var(--primary)"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {depot ? (
          <g data-marker="depot" transform={at(depot)}>
            <rect x={-radius} y={-radius} width={radius * 2} height={radius * 2} rx={6} fill="var(--ink-strong)" stroke="var(--bg)" strokeWidth={2} />
            {/* mái và thân kho, vẽ tay để không cần icon HTML trong SVG */}
            <path transform={drawn} d="M-6 -1 L0 -5.5 L6 -1 V6 H-6 Z" fill="none" stroke="var(--bg)" strokeWidth={1.5} strokeLinejoin="round" />
          </g>
        ) : null}
        {data.stops.map((stop, index) => {
          const point = stops[index]
          if (!point) return null
          return (
            <g key={stop.id} data-marker="stop" transform={at(point)}>
              <circle r={radius} fill={stopColor(stop.number)} stroke="var(--bg)" strokeWidth={2} />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fill={stopForeground(stop.number)}
                className={cn('font-mono font-semibold tabular-nums', look.number)}
              >
                {stop.number}
              </text>
            </g>
          )
        })}
        {(data.others ?? []).map((other, index) => {
          const point = others[index]
          if (!point) return null
          return (
            <g key={other.id} data-marker="other-vehicle" transform={at(point)}>
              <circle r={radius - 2} fill="var(--bg)" stroke="var(--n-500)" strokeWidth={2} />
              <circle r={3.5} fill="var(--n-500)" />
              {other.tag ? <VehicleTag text={other.tag} marker={point} frame={frame} look={look} /> : null}
            </g>
          )
        })}
        {vehicle ? (
          <g data-marker="vehicle" transform={at(vehicle)}>
            <g transform={`rotate(${data.vehicle?.heading ?? 0})`}>
              <circle r={radius + 1} fill="var(--bg)" stroke="var(--primary)" strokeWidth={2} />
              <polygon transform={drawn} points="0,-10 -4.5,4 4.5,4" fill="var(--primary)" />
            </g>
            {data.vehicle?.tag ? <VehicleTag text={data.vehicle.tag} marker={vehicle} frame={frame} look={look} /> : null}
          </g>
        ) : null}
      </svg>
    </div>
  )
}

/** Nhãn ngắn cạnh mốc xe (mã chuyến, nguồn vị trí), viền nền để đọc được khi đè lên đường tuyến; sát mép thì dời vào trong. */
function VehicleTag({ text, marker, frame, look }: { text: string; marker: SketchPoint; frame: Frame; look: Look }) {
  // SVG không đo được chữ trước khi vẽ: ước lượng theo cỡ chữ (bề ngang trung bình 0,58 em mỗi ký tự).
  const box = { width: text.length * look.tagSize * 0.58, height: look.tagSize * 1.3 }
  const { shiftX, above } = tagPlacement(marker, box, frame, look.radius)
  const y = above ? -(look.radius + TAG_GAP + look.tagSize * 0.25) : look.radius + TAG_GAP + look.tagSize * 0.85
  return (
    <text x={shiftX} y={y} textAnchor="middle" fill="var(--ink-1)" stroke="var(--bg)" strokeWidth={3} paintOrder="stroke" className={cn('font-medium', look.tag)}>
      {text}
    </text>
  )
}
