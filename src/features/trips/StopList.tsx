import { Warehouse } from 'lucide-react'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { ROUTE_LINE } from './route-line'
import type { StopEta, StopState } from './stop-state'
import { StopCard } from './StopCard'
import { SortableStops, type StopMove } from './SortableStops'
import type { StopItem } from './trip-summary'

/**
 * Danh sách dọc các điểm giao của kho mẫu: kho xuất phát rồi các điểm theo thứ tự giao; điểm cuối được xếp sâu nhất trong thùng. Khi sửa
 * được thì kéo lên xuống (chuột hoặc bàn phím, dnd-kit) hoặc bấm hai nút mũi tên ở từng điểm; cả hai chỉ đổi bản nháp của nơi gọi, thứ
 * tự chỉ lưu khi chốt (`StopOrderPanel`). Chuyến có tuyến thì mỗi điểm thêm giờ đến dự kiến và mức hạn. `states` có khi chuyến đang
 * giao / đã hoàn thành.
 */
export function StopList({ stops, states, etas, flagMissingCoordinates = false, depotName, departureTime, departedAt, readOnly = true, onReorder, onMove, onRemove, selectedStop = null, onSelectStop }: {
  stops: readonly StopItem[]
  states?: readonly StopState[]
  /** Giờ đến và mức hạn theo mã điểm: của tuyến theo thứ tự đã chốt (FE-4b-09), hoặc tính từ vị trí xe khi chuyến đang chạy (FE-6-09). */
  etas?: ReadonlyMap<string, StopEta>
  /** Chuyến còn lập kế hoạch: gắn nhãn cho điểm chưa có toạ độ. */
  flagMissingCoordinates?: boolean
  /** Tên kho xuất phát của chuyến (FE-4b-04). */
  depotName?: string
  /** Giờ xuất phát theo kế hoạch `HH:mm` (giờ Việt Nam) — hiện khi xe chưa rời kho. */
  departureTime?: string
  /** Giờ xe rời kho, khi chuyến đã bắt đầu giao. */
  departedAt?: string
  readOnly?: boolean
  /** Thả một điểm ở chỗ mới: mã các điểm theo thứ tự mới. */
  onReorder?: (ids: readonly string[]) => void
  /** Đưa một điểm lên trước (`-1`) hoặc ra sau (`1`) một lượt. */
  onMove?: StopMove
  onRemove?: (stopId: string) => void
  /** Số **đang lưu** của điểm đang lọc bảng kiện (kiện đánh số theo thứ tự đã lưu); bấm lại thì bỏ lọc (`null`). Lọc được cả khi chỉ xem. */
  selectedStop?: number | null
  onSelectStop?: (stopNumber: number | null) => void
}) {
  const t = useT()
  const format = useFormat()

  return (
    <SortableStops stops={stops} className={cn('m-0 flex list-none flex-col p-0', ROUTE_LINE, readOnly ? '[&>li]:before:left-5' : '[&>li]:before:left-10.25')} onReorder={onReorder}>
      <li className="relative z-1 flex items-center gap-2.5 border-b border-line-soft py-2.5 pr-2 pl-2">
        {readOnly ? null : <span aria-hidden className="w-2.5 flex-none" />}
        <span aria-hidden className="grid size-6.5 flex-none place-items-center rounded-sm bg-n-50 text-ink-2 ring-1 ring-border ring-inset">
          <Warehouse className="size-4" strokeWidth={1.5} />
        </span>
        <span className="min-w-0 flex-1 text-body text-ink-2">{depotName ?? t('trips.route.depot')}</span>
        {departedAt || departureTime ? (
          <span className="flex-none text-small text-ink-2 tabular-nums">
            {departedAt ? t('trips.route.departed', { time: format.time(departedAt) }) : t('trips.route.plannedDeparture', { time: departureTime ?? '' })}
          </span>
        ) : null}
      </li>
      {stops.map((stop, index) => {
        const state = states?.[index]
        const savedNumber = stop.savedNumber ?? stop.number
        return (
          <StopCard
            key={stop.id}
            stop={stop}
            total={stops.length}
            state={state}
            eta={etas?.get(stop.id)}
            missingCoordinates={flagMissingCoordinates && (stop.lat === undefined || stop.lng === undefined)}
            readOnly={readOnly}
            first={index === 0}
            last={index === stops.length - 1}
            selected={selectedStop === savedNumber}
            onSelect={onSelectStop ? () => onSelectStop(selectedStop === savedNumber ? null : savedNumber) : undefined}
            onMove={onMove ? (delta) => onMove(stop.id, delta) : undefined}
            onRemove={onRemove ? () => onRemove(stop.id) : undefined}
          />
        )
      })}
    </SortableStops>
  )
}
