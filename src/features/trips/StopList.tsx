import { Clock, Warehouse } from 'lucide-react'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { StopEta, StopState } from './stop-state'
import { StopCard } from './StopCard'
import { StopArrow, StopLeg } from './StopCardParts'
import { SortableStops, type StopMove } from './SortableStops'
import type { StopItem } from './trip-summary'

/** Quá 6 điểm giao thì mỗi điểm rộng cố định và khung cuộn ngang; từ 6 trở xuống thì chia đều chiều rộng. */
const SCROLL_AFTER = 6

/**
 * Hàng điểm giao của sơ đồ tuyến (V2.3), chung cho kho mẫu và máy chủ: kho xuất phát rồi các điểm theo thứ tự giao; điểm cuối được xếp
 * sâu nhất trong thùng. Khi sửa được thì kéo ngang (chuột hoặc bàn phím, dnd-kit) hoặc bấm hai nút mũi tên ở từng điểm; cả hai chỉ đổi bản
 * nháp của nơi gọi, thứ tự chỉ lưu khi chốt (`StopOrderPanel`). Chuyến có tuyến thì mỗi điểm thêm giờ đến dự kiến và mức hạn. `states` có
 * khi chuyến đang giao / đã hoàn thành: đoạn đường nối thay cho mũi tên.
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
  const wide = stops.length > SCROLL_AFTER

  return (
    <div className="overflow-x-auto">
      <SortableStops stops={stops} className={cn('m-0 flex list-none items-stretch p-3', wide ? 'w-max' : 'w-full')} onReorder={onReorder}>
        <li className={cn('flex flex-none gap-2.5 py-2 pr-4 pl-2', states ? 'items-start' : 'items-center border-r border-dashed border-border')}>
          <span aria-hidden className="grid size-7 flex-none place-items-center rounded-sm bg-n-50 text-ink-2 ring-1 ring-border ring-inset">
            <Warehouse className="size-4" strokeWidth={1.5} />
          </span>
          <span className="flex flex-col gap-1">
            <span className="font-display text-body leading-7 font-[650] whitespace-nowrap text-ink-strong font-stretch-105%">{t('trips.route.depot')}</span>
            {depotName ? <span className="-mt-1.5 max-w-48 truncate text-fine text-ink-3" title={depotName}>{depotName}</span> : null}
            {departedAt ? (
              <span className="flex items-center gap-1.5 text-small whitespace-nowrap text-ink-2">
                <Clock aria-hidden className="size-3.5 text-ink-3" strokeWidth={1.75} />
                {t('trips.route.departed', { time: format.time(departedAt) })}
              </span>
            ) : departureTime ? (
              <span className="flex items-center gap-1.5 text-small whitespace-nowrap text-ink-2">
                <Clock aria-hidden className="size-3.5 text-ink-3" strokeWidth={1.75} />
                <span className="tabular-nums">{t('trips.route.plannedDeparture', { time: departureTime })}</span>
              </span>
            ) : null}
          </span>
        </li>
        {stops.map((stop, index) => {
          const state = states?.[index]
          const savedNumber = stop.savedNumber ?? stop.number
          return (
            <StopCard
              key={stop.id}
              stop={stop}
              total={stops.length}
              wide={wide}
              state={state}
              eta={etas?.get(stop.id)}
              missingCoordinates={flagMissingCoordinates && (stop.lat === undefined || stop.lng === undefined)}
              lead={state ? <StopLeg state={state} /> : index > 0 ? <StopArrow /> : <span aria-hidden className="w-2 flex-none" />}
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
    </div>
  )
}
