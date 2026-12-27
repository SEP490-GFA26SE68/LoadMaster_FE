import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { MoveButton, StopBody } from './StopCardParts'
import { stateLabel, type StopEta, type StopState } from './stop-state'
import type { StopItem } from './trip-summary'

const iconButton = cn(
  'grid flex-none place-items-center rounded-sm text-ink-3 transition-colors duration-(--dur-fast) ease-standard',
  'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
)

/**
 * Một điểm giao trên sơ đồ tuyến (V2.3 `ChiTietChuyen.jpg`): mốc màu định danh kèm số, tên, địa chỉ, số kiện · khối lượng; điểm có yêu
 * cầu giao thì thêm hạn sớm nhất và ưu tiên cao nhất của các yêu cầu ở điểm đó (FE-4b-04, D-73); khi chuyến đang giao thì thêm trạng
 * thái giao. Chuyến có tuyến (FE-4b-09) thì thêm giờ đến dự kiến và mức hạn; điểm chưa có toạ độ mang nhãn "Chưa có toạ độ" khi chuyến
 * còn lập kế hoạch. Là một `<li>` kéo được để đổi thứ tự (LM-046, dnd-kit, cả bàn phím) khi chuyến còn sửa được, kèm hai nút đưa lên
 * trước / ra sau một lượt; điểm bị dời ở bản nháp chưa chốt ghi thêm lượt đang lưu. Bấm tên để lọc bảng kiện (nút `aria-pressed`). Dòng `sr-only` đầu tiên đọc đủ điểm theo thứ tự cho trình đọc màn hình.
 *
 * Lệch có chủ ý khỏi mục 5 AGENTS.md: thẻ đang kéo dùng bóng `--e3` — lớp đang nhấc khỏi mặt phẳng.
 */
export function StopCard({ stop, total, lead, state, eta, missingCoordinates = false, readOnly = true, selected = false, onSelect, onMove, onRemove, first = false, last = false, wide = false }: {
  stop: StopItem
  total: number
  /** Mũi tên hoặc đoạn đường tới điểm này, nằm trong `<li>` để danh sách chỉ có kho và các điểm. */
  lead?: ReactNode
  state?: StopState
  /** Giờ đến dự kiến và mức hạn của điểm: của tuyến theo thứ tự đã chốt, hoặc tính từ vị trí xe khi chuyến đang chạy (`arrived`: xe đã tới). */
  eta?: StopEta
  /** Điểm chưa có toạ độ: thứ tự vẫn chốt được nhưng chưa tính được giờ đến. */
  missingCoordinates?: boolean
  /** Không kéo, không xoá: người chỉ xem hoặc chuyến đã khoá (D-41, D-45). */
  readOnly?: boolean
  selected?: boolean
  onSelect?: () => void
  /** Đưa điểm lên trước (`-1`) hoặc ra sau (`1`) một lượt; vắng thì không có hai nút. */
  onMove?: (delta: -1 | 1) => void
  onRemove?: () => void
  first?: boolean
  last?: boolean
  /** Quá 6 điểm: mỗi điểm rộng cố định, khung cuộn ngang. */
  wide?: boolean
}) {
  const t = useT()
  const format = useFormat()
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: stop.id, disabled: readOnly })
  const cargo = stop.packageCount === undefined || stop.weightKg === undefined
    ? null
    : { packages: t('common.packageCount', { count: stop.packageCount }), weight: format.weight(stop.weightKg) }
  const position = { number: stop.number, total, name: stop.name }
  const body = (
    <StopBody stop={stop} cargo={cargo ? `${cargo.packages} · ${cargo.weight}` : null} state={state} eta={eta} missingCoordinates={missingCoordinates} />
  )

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition: transition ?? undefined }}
      className={cn('relative flex min-w-0 items-stretch', wide ? 'w-64 flex-none' : 'flex-1', isDragging ? 'z-2' : 'z-1')}
    >
      <span className="sr-only">
        {cargo ? t('trips.route.stop', { ...position, ...cargo }) : t('stopOrder.stop', position)}
        {stop.savedNumber === undefined ? null : `, ${t('stopOrder.was', { number: stop.savedNumber })}`}
        {stop.deadline ? `, ${t('trips.route.deadlineA11y', { time: format.time(stop.deadline), date: format.date(stop.deadline) })}` : null}
        {stop.priority ? `, ${t('trips.route.priorityA11y', { priority: t(`requirements.priority.${stop.priority}`) })}` : null}
        {eta ? `, ${t(eta.arrived ? 'trips.routePlan.arrivedA11y' : 'trips.routePlan.etaA11y', { time: format.time(eta.eta), date: format.date(eta.eta) })}` : null}
        {eta?.deadlineStatus ? `, ${t(`common.deadlineStatuses.${eta.deadlineStatus}`)}` : null}
        {missingCoordinates ? `, ${t('trips.routePlan.missingCoordinates')}` : null}
        {state ? `, ${stateLabel(state, t, format)}` : null}
      </span>
      {lead}
      <div
        className={cn(
          'group relative flex min-w-0 items-start gap-1 rounded-md border py-2.5 pr-2.5 pl-2',
          // Đang giao: điểm rộng theo nội dung (tối đa 340 px), đoạn đường giãn phần còn lại (`ChiTietChuyenDangGiao.jpg`)
          state ? 'max-w-85 flex-[0_1_auto]' : 'flex-1',
          isDragging ? 'border-primary bg-bg shadow-e3' : selected ? 'border-cyan-200 bg-cyan-50' : 'border-transparent',
        )}
      >
        {readOnly ? null : (
          <button
            ref={setActivatorNodeRef}
            type="button"
            aria-label={t('trips.stops.dragHandle', { name: stop.name })}
            title={t('trips.stops.hint')}
            className={cn(iconButton, 'mt-1 h-6 w-4 text-text-disabled', isDragging ? 'cursor-grabbing' : 'cursor-grab')}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-4" aria-hidden />
          </button>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {onSelect ? (
            <button
              type="button"
              aria-pressed={selected}
              aria-label={t('trips.stops.filter', { number: stop.number, name: stop.name })}
              onClick={onSelect}
              className="flex min-w-0 cursor-pointer items-start gap-2.5 rounded-sm text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {body}
            </button>
          ) : (
            <div aria-hidden className="flex min-w-0 items-start gap-2.5">{body}</div>
          )}
          {readOnly || !onMove ? null : (
            <div className="flex gap-1.5 pl-9">
              <MoveButton stopId={stop.id} direction="earlier" label={t('stopOrder.moveEarlier', { name: stop.name })} disabled={first} onMove={() => onMove(-1)} />
              <MoveButton stopId={stop.id} direction="later" label={t('stopOrder.moveLater', { name: stop.name })} disabled={last} onMove={() => onMove(1)} />
            </div>
          )}
        </div>
        {readOnly || !onRemove ? null : (
          // Nút xoá nổi ở góc, hiện khi rê chuột hoặc có tiêu điểm trong thẻ (màn điều phối chỉ hỗ trợ desktop; màn cảm ứng luôn hiện)
          <button
            type="button"
            aria-label={t('trips.stops.remove', { name: stop.name })}
            onClick={onRemove}
            className={cn(
              iconButton,
              'absolute top-1.5 right-1.5 size-7 bg-surface shadow-e1 hover:bg-n-100',
              'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100',
            )}
          >
            <Trash2 className="size-4" strokeWidth={1.5} aria-hidden />
          </button>
        )}
      </div>
    </li>
  )
}
