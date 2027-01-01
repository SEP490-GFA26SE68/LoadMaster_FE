import { Warehouse } from 'lucide-react'
import type { ReactNode } from 'react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { ServerStopRow } from './ServerStopRow'
import { SortableStops, type StopMove } from './SortableStops'
import type { StopEta } from './stop-state'
import type { StopItem } from './trip-summary'
import { ROUTE_LINE } from './route-line'
import type { TripStopApiResponse } from './trips-backend-api'

/**
 * Danh sách điểm giao dọc của chuyến trên máy chủ: kho xuất phát rồi mỗi điểm một dòng theo thứ tự giao, đứng cạnh bản đồ. Khi sửa được
 * thì kéo lên xuống hoặc bấm hai nút mũi tên; cả hai chỉ đổi bản nháp, thứ tự chỉ lưu khi chốt (`StopOrderPanel`).
 */
export function ServerStopList({ stops, server, etas, departureDay, departureTime, depotName, flagMissingCoordinates = false, underway = false, cancelled = false, readOnly = true, onReorder, onMove, actionOf }: {
  /** Các điểm theo thứ tự đang hiện (bản nháp nếu đang sắp). */
  stops: readonly StopItem[]
  /** Chính các điểm đó như máy chủ trả. */
  server: readonly TripStopApiResponse[]
  etas?: ReadonlyMap<string, StopEta>
  departureDay?: string
  /** Giờ xuất phát theo kế hoạch `HH:mm`, khi xe chưa rời kho. */
  departureTime?: string
  depotName?: string
  flagMissingCoordinates?: boolean
  underway?: boolean
  /** Chuyến đã huỷ: điểm chưa giao không còn chờ giao nữa. */
  cancelled?: boolean
  readOnly?: boolean
  onReorder?: (ids: readonly string[]) => void
  onMove?: StopMove
  /** Nút của riêng một điểm (gỡ yêu cầu giao). */
  actionOf?: (stop: TripStopApiResponse) => ReactNode
}) {
  const t = useT()
  const byId = new Map(server.map((stop) => [String(stop.id), stop]))
  return (
    <SortableStops stops={stops} className={cn('m-0 flex list-none flex-col p-0', ROUTE_LINE, readOnly ? '[&>li]:before:left-4.5' : '[&>li]:before:left-12')} onReorder={onReorder}>
      <li className="relative z-1 flex flex-wrap items-center gap-x-2.5 border-b border-line-soft px-1.5 pb-2.5">
        {readOnly ? null : <span aria-hidden className="-ml-1 w-6 flex-none" />}
        <span aria-hidden className="grid size-6.5 flex-none place-items-center rounded-sm bg-n-50 text-ink-2 ring-1 ring-border ring-inset">
          <Warehouse className="size-4" strokeWidth={1.5} />
        </span>
        <span className="min-w-0 flex-1 basis-28">
          <span className="text-body text-ink-2">{depotName || t('trips.route.depot')}</span>
        </span>
        {departureTime ? <span className="ml-auto flex-none text-small text-ink-2 tabular-nums">{t('trips.route.plannedDeparture', { time: departureTime })}</span> : null}
      </li>
      {stops.map((stop) => {
        const source = byId.get(stop.id)
        return source === undefined ? null : (
          <ServerStopRow
            key={stop.id}
            stop={stop}
            server={source}
            total={stops.length}
            eta={etas?.get(stop.id)}
            departureDay={departureDay}
            missingCoordinates={flagMissingCoordinates && (stop.lat === undefined || stop.lng === undefined)}
            underway={underway && !(cancelled && source.status === 'PENDING')}
            readOnly={readOnly}
            onMove={onMove ? (delta) => onMove(stop.id, delta) : undefined}
            action={actionOf?.(source)}
          />
        )
      })}
    </SortableStops>
  )
}
