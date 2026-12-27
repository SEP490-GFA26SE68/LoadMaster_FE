import type { ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Clock, Navigation, type LucideIcon } from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import type { DeadlineStatus } from '@/domain/routing'
import { RequirementPriorityTag } from '@/features/requirements/requirement-look'
import { useFormat, useT } from '@/lib/i18n'
import { stopColor, stopForeground } from '@/lib/stops'
import { cn } from '@/lib/utils'
import type { StopEta, StopState } from './stop-state'
import type { StopItem } from './trip-summary'

/** Mức hạn của điểm theo giờ đến dự kiến (FE-4b-09, PRD v2 mục 7.3): kịp hạn xanh lá, sát hạn hổ phách, trễ hạn dự kiến đỏ — luôn kèm chữ. */
export const DEADLINE_TONE: Readonly<Record<DeadlineStatus, BadgeTone>> = { OK: 'success', AT_RISK: 'warning', MISSED: 'danger' }

/**
 * Nút đưa một điểm lên trước hoặc ra sau một lượt giao. `data-move` + `data-stop`: điểm đổi chỗ thì React dời cả thẻ và nút mất tiêu
 * điểm, danh sách tìm lại đúng nút vừa bấm theo hai thuộc tính này (`SortableStops`). `vertical`: mũi tên lên xuống, không viền, cho danh
 * sách dọc.
 */
export function MoveButton({ stopId, direction, label, disabled, vertical = false, onMove }: {
  stopId: string; direction: 'earlier' | 'later'; label: string; disabled: boolean; vertical?: boolean; onMove: () => void
}) {
  const Icon = vertical ? (direction === 'earlier' ? ArrowUp : ArrowDown) : direction === 'earlier' ? ArrowLeft : ArrowRight
  return (
    <Button variant={vertical ? 'ghost' : 'secondary'} size="icon" data-stop={stopId} data-move={direction} aria-label={label} title={label} disabled={disabled} onClick={onMove}>
      <Icon strokeWidth={1.5} />
    </Button>
  )
}

/** Mũi tên giữa hai điểm khi chưa giao. */
export function StopArrow() {
  return <ArrowRight aria-hidden className="mx-1 size-4 flex-none self-center text-n-600" strokeWidth={1.75} />
}

/** Đoạn đường tới một điểm khi đang giao: tới điểm đã giao liền xanh lá, tới điểm đang giao chuyển sang xanh lam, còn lại nét đứt. */
export function StopLeg({ state }: { state: StopState }) {
  return (
    <span
      aria-hidden
      className={cn(
        'mx-4 mt-6 h-0.75 min-w-12 flex-1 rounded-full',
        state.kind === 'done' && 'bg-green-500',
        state.kind === 'current' && 'bg-linear-to-r from-green-500 to-azure-500',
        state.kind === 'pending' && 'bg-[repeating-linear-gradient(90deg,var(--n-400)_0_5px,transparent_5px_10px)]',
      )}
    />
  )
}

export function StopBody({ stop, cargo, state, eta, missingCoordinates }: {
  stop: StopItem
  /** "24 kiện · 1.120 kg"; `null` khi nguồn không trả số kiện của điểm. */
  cargo: string | null
  state?: StopState
  eta?: StopEta
  missingCoordinates: boolean
}) {
  const t = useT()
  const format = useFormat()
  return (
    <>
      <span
        data-stop-marker={stop.number}
        className={cn(
          'relative grid size-6.5 flex-none place-items-center rounded-sm font-mono text-small font-semibold',
          state?.kind === 'current' && 'shadow-[0_0_0_3px_var(--bg),0_0_0_5px_var(--azure-500)]',
        )}
        style={{ background: stopColor(stop.number), color: stopForeground(stop.number) }}
      >
        {stop.number}
        {state?.kind === 'done' ? (
          <span className="absolute -top-1.5 -right-1.5 grid size-4 place-items-center rounded-full bg-green-500 text-white ring-2 ring-bg">
            <Check className="size-2.5" strokeWidth={3.5} />
          </span>
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="line-clamp-2 text-body font-semibold text-ink-strong">{stop.name}</span>
        {stop.savedNumber === undefined ? null : (
          <span className="text-small font-semibold text-amber-700">{t('stopOrder.was', { number: stop.savedNumber })}</span>
        )}
        {stop.address ? <span className="mt-0.5 line-clamp-2 text-fine text-ink-3">{stop.address}</span> : null}
        {cargo ? <span className={cn('mt-1 text-small tabular-nums', stop.packageCount === 0 ? 'text-ink-3' : 'font-medium text-ink-2')}>{cargo}</span> : null}
        {stop.deadline ? (
          <TimeLine icon={Clock} text={t('trips.route.deadline', { time: format.time(stop.deadline), date: format.dayMonth(stop.deadline) })}>
            {stop.priority ? <RequirementPriorityTag priority={stop.priority} /> : null}
          </TimeLine>
        ) : null}
        {eta ? (
          <TimeLine icon={Navigation} text={t(eta.arrived ? 'trips.routePlan.arrived' : 'trips.routePlan.eta', { time: format.time(eta.eta), date: format.dayMonth(eta.eta) })}>
            {eta.deadlineStatus ? <Badge shape="tag" tone={DEADLINE_TONE[eta.deadlineStatus]}>{t(`common.deadlineStatuses.${eta.deadlineStatus}`)}</Badge> : null}
          </TimeLine>
        ) : null}
        {/* Chữ thường xuống dòng được — thẻ điểm hẹp khi chuyến nhiều điểm */}
        {missingCoordinates ? <span className="mt-1 text-small font-semibold text-amber-700">{t('trips.routePlan.missingCoordinates')}</span> : null}
        {state ? <StateLine state={state} total={stop.packageCount ?? 0} /> : null}
      </span>
    </>
  )
}

/** Một mốc giờ của điểm. Thẻ hẹp thì chữ xuống dòng ngay cạnh biểu tượng, nhãn đi sau; biểu tượng không đứng một mình một dòng. */
function TimeLine({ icon: Icon, text, children }: { icon: LucideIcon; text: string; children: ReactNode }) {
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-small text-ink-2">
      <span className="flex min-w-0 items-start gap-1.5">
        <Icon aria-hidden className="mt-0.5 size-3.5 flex-none text-ink-3" strokeWidth={1.75} />
        <span className="tabular-nums">{text}</span>
      </span>
      {children}
    </span>
  )
}

function StateLine({ state, total }: { state: StopState; total: number }) {
  const t = useT()
  const format = useFormat()
  const issues = state.issues > 0 ? (
    <span className="ml-1 inline-flex h-5 items-center rounded-sm bg-amber-50 px-1.5 text-note font-semibold text-amber-700">
      {t('trips.route.issueTag', { count: state.issues })}
    </span>
  ) : null
  if (state.kind === 'done') {
    return (
      <span className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-small font-semibold text-green-700">
        {t('trips.route.state.done', { time: format.time(state.at) })}
        {issues}
      </span>
    )
  }
  if (state.kind === 'current') {
    return (
      <span className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-small">
        <span className="size-1.75 flex-none rounded-full bg-azure-500 shadow-[0_0_0_3px_color-mix(in_srgb,var(--azure-500)_22%,transparent)]" />
        <span className="font-semibold text-azure-700">{t('trips.route.state.current')}</span>
        <span className="text-ink-2">· {t('trips.route.unloaded', { done: format.integer(state.unloaded), total: format.integer(total) })}</span>
        {issues}
      </span>
    )
  }
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-small text-ink-3">
      <span className="size-1.75 flex-none rounded-full shadow-[inset_0_0_0_1.5px_var(--n-500)]" />
      {t('trips.route.state.pending')}
      {issues}
    </span>
  )
}
