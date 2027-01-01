import { Truck, Warehouse } from 'lucide-react'
import { stopColor, stopForeground } from '@/lib/stops'

const base = 'grid place-items-center border-2 border-bg shadow-e1'

/**
 * Mốc điểm giao: hình tròn màu điểm giao, luôn kèm số (AGENTS mục 10). Bản đồ hẹp hơn 512 px (`@container/map` của `RouteMapCanvas`)
 * thì mốc to hơn và số 16 px. Trang trí — tên điểm nằm ở danh sách `sr-only` của `RouteMap`.
 */
export function StopMarker({ number }: { number: number }) {
  return (
    <span
      className={`${base} size-7 rounded-full font-mono text-caption leading-none font-semibold tabular-nums @max-lg/map:size-8 @max-lg/map:text-body-lg @max-lg/map:leading-none`}
      style={{ background: stopColor(number), color: stopForeground(number) }}
    >
      {number}
    </span>
  )
}

/** Mốc kho xuất phát: ô vuông tối có icon kho — khác hình với điểm giao, không dựa vào màu. */
export function DepotMarker() {
  return (
    <span className={`${base} size-7 rounded-sm bg-ink-strong text-bg`}>
      <Warehouse className="size-4" strokeWidth={1.75} />
    </span>
  )
}

/**
 * Mốc vị trí xe: vòng trắng viền cyan có icon xe. `muted` là xe của chuyến khác (màn Giám sát): viền và icon xám, nhỏ hơn một bậc —
 * khác cả cỡ, không chỉ khác màu. `tag` là nhãn ngắn ngay dưới mốc (mã chuyến, nguồn vị trí); mốc vẫn neo đúng tâm vòng tròn. Sát
 * mép bản đồ thì `placeVehicleTag` dời nhãn vào trong hoặc lật lên trên (`data-side`).
 */
export function VehicleMarker({ tag, muted = false, heading }: { tag?: string; muted?: boolean; heading?: number }) {
  return (
    <span className="relative grid place-items-center">
      <span
        className={`grid place-items-center rounded-full border-2 bg-bg shadow-e1 ${muted ? 'size-7 border-n-500 text-ink-2' : 'size-8 border-primary text-primary'}`}
        style={heading === undefined ? undefined : { transform: `rotate(${heading - 90}deg)` }}
      >
        <Truck className="size-4" strokeWidth={1.75} />
      </span>
      {tag ? (
        <span
          data-vehicle-tag
          className={`absolute top-full my-1 rounded-sm border px-1.5 py-0.5 text-micro font-semibold whitespace-nowrap shadow-e1 @max-lg/map:text-body data-[side=above]:top-auto data-[side=above]:bottom-full ${muted ? 'border-border bg-bg text-ink-1' : 'border-primary bg-primary-bg text-primary'}`}
        >
          {tag}
        </span>
      ) : null}
    </span>
  )
}
