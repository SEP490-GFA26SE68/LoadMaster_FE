import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { isoFromBackendOrNull } from '@/lib/backend-time'
import { useFormat, useT, type TFunction } from '@/lib/i18n'
import { stopColor, stopForeground } from '@/lib/stops'
import { cn } from '@/lib/utils'
import type { StopEta } from './stop-state'
import { DEADLINE_TONE, MoveButton } from './StopCardParts'
import type { StopItem } from './trip-summary'
import type { TripStopApiResponse } from './trips-backend-api'

function statusText(status: string, t: TFunction): string | null {
  switch (status) {
    case 'PENDING': case 'ARRIVED': case 'DELIVERED': case 'FAILED': case 'SKIPPED': return t(`trips.detail.stopStatus.${status}`)
    default: return null
  }
}

/** Chip của điểm — tối đa một, chỉ cho điều khác thường: giao hỏng / bỏ qua, rồi mới tới đến trễ, sát hạn, trễ hạn dự kiến. */
function chipOf(status: string, late: boolean, eta: StopEta | undefined, t: TFunction): { tone: BadgeTone; text: string } | null {
  if (status === 'FAILED' || status === 'SKIPPED') return { tone: status === 'FAILED' ? 'danger' : 'warning', text: t(`trips.detail.stopStatus.${status}`) }
  if (late) return { tone: 'danger', text: t('common.arrivalStatuses.late') }
  if (eta?.deadlineStatus === undefined || eta.deadlineStatus === 'OK') return null
  return { tone: DEADLINE_TONE[eta.deadlineStatus], text: t(`common.deadlineStatuses.${eta.deadlineStatus}`) }
}

const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase()

/**
 * Một điểm giao của chuyến trên máy chủ, đúng một dòng: số trên màu điểm giao, tên, giờ đến kèm hạn, và các nút sửa. Địa chỉ chỉ hiện khi
 * khác tên. Chữ thường là bình thường; chỉ điều khác thường mới có chip màu. Dòng `sr-only` đọc đủ điểm cho trình đọc màn hình.
 */
export function ServerStopRow({ stop, server, total, eta, departureDay, missingCoordinates, underway, readOnly, onMove, action }: {
  stop: StopItem
  server: TripStopApiResponse
  total: number
  /** Giờ đến kế hoạch của thứ tự đang lưu; vắng khi thứ tự chưa có tuyến hoặc đang sắp dở. */
  eta?: StopEta
  /** Ngày xe xuất phát (`dd/mm`): giờ rơi vào ngày khác thì ghi thêm ngày. */
  departureDay?: string
  missingCoordinates: boolean
  /** Xe đã rời kho: ghi trạng thái giao của từng điểm. */
  underway: boolean
  readOnly: boolean
  onMove?: (delta: -1 | 1) => void
  action?: ReactNode
}) {
  const t = useT()
  const format = useFormat()
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: stop.id, disabled: readOnly })
  const arrivedAt = isoFromBackendOrNull(server.actualArrival)
  const at = arrivedAt ?? eta?.eta ?? null
  const late = arrivedAt !== null && stop.deadline !== undefined && Date.parse(arrivedAt) > Date.parse(stop.deadline)
  const plan = arrivedAt === null ? eta : undefined
  const chip = chipOf(server.status, late, plan, t)
  const status = underway ? statusText(server.status, t) : null
  const clock = (iso: string) => (format.dayMonth(iso) === departureDay ? format.time(iso) : `${format.time(iso)} ${format.dayMonth(iso)}`)
  const spoken = [
    t('stopOrder.stop', { number: stop.number, total, name: stop.name }),
    stop.savedNumber === undefined ? null : t('stopOrder.was', { number: stop.savedNumber }),
    at === null ? null : t(arrivedAt === null ? 'trips.routePlan.eta' : 'trips.routePlan.arrived', { time: format.time(at), date: format.dayMonth(at) }),
    stop.deadline === undefined ? null : t('trips.route.deadlineA11y', { time: format.time(stop.deadline), date: format.date(stop.deadline) }),
    plan?.deadlineStatus === 'OK' ? t('common.deadlineStatuses.OK') : null,
  ].filter((part) => part !== null)

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition: transition ?? undefined }}
      className={cn(
        'relative flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 pr-1.5 pl-1.5',
        isDragging ? 'z-2 rounded-md bg-bg shadow-e3' : 'z-1 border-b border-line-soft last:border-b-0',
      )}
    >
      <span className="sr-only">{spoken.join(', ')}</span>
      <div className="flex min-w-0 flex-1 basis-48 items-center gap-2.5">
        {readOnly ? null : (
          <button
            ref={setActivatorNodeRef}
            type="button"
            aria-label={t('trips.stops.dragHandle', { name: stop.name })}
            title={t('trips.stops.hint')}
            className="-ml-1 grid h-9 w-6 flex-none cursor-grab touch-none place-items-center rounded-sm text-ink-3 outline-none hover:text-ink-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-4" strokeWidth={1.75} />
          </button>
        )}
        <span
          aria-hidden
          data-stop-marker={stop.number}
          className="grid size-6.5 flex-none place-items-center rounded-sm font-mono text-small font-semibold"
          style={{ background: stopColor(stop.number), color: stopForeground(stop.number) }}
        >
          {stop.number}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span aria-hidden className="line-clamp-2 text-body font-semibold text-ink-strong">{stop.name}</span>
          {stop.savedNumber === undefined ? null : <span aria-hidden className="text-small font-semibold text-amber-700">{t('stopOrder.was', { number: stop.savedNumber })}</span>}
          {stop.address !== '' && !same(stop.address, stop.name) ? <span className="line-clamp-1 text-small text-ink-3" title={stop.address}>{stop.address}</span> : null}
          {missingCoordinates ? <span className="text-small font-semibold text-amber-700">{t('trips.routePlan.missingCoordinates')}</span> : null}
          {chip ? <Badge shape="tag" tone={chip.tone} className="mt-1 self-start">{chip.text}</Badge> : null}
          {status !== null && status !== chip?.text ? <span className="text-small text-text-2">{status}</span> : null}
        </span>
      </div>
      <div className="flex flex-none items-center gap-1.5">
        {at === null && stop.deadline === undefined ? null : (
          <span aria-hidden className="flex min-w-16 flex-col items-end tabular-nums">
            {at === null ? null : <span className="text-body font-semibold text-ink-strong">{clock(at)}</span>}
            {stop.deadline === undefined ? null : <span className="text-small text-ink-3">{t('trips.route.due', { time: clock(stop.deadline) })}</span>}
          </span>
        )}
      </div>
      {onMove || action ? (
        <div className="ml-auto flex flex-none items-center">
          {onMove ? (
            <>
              <MoveButton vertical stopId={stop.id} direction="earlier" label={t('stopOrder.moveEarlier', { name: stop.name })} disabled={stop.number === 1} onMove={() => onMove(-1)} />
              <MoveButton vertical stopId={stop.id} direction="later" label={t('stopOrder.moveLater', { name: stop.name })} disabled={stop.number === total} onMove={() => onMove(1)} />
            </>
          ) : null}
          {action}
        </div>
      ) : null}
    </li>
  )
}
