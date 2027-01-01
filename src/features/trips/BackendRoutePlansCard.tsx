import { Columns2 } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router'
import { FoldMotion } from '@/components/FoldMotion'
import { HistoryToggle } from '@/components/HistoryToggle'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { useRecentHistory } from '@/components/useRecentHistory'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { ApproveRoutePlanButton } from './ApproveRoutePlanButton'
import { backendDateTimeText } from './backend-date-text'
import { isOutdatedRun, type RouteProposal } from './route-proposals'
import type { TripStopApiResponse } from './trips-backend-api'
import { useBackendRoutePlansQuery } from './useBackendTripQuery'

type Run = { readonly runId: string | null; readonly plans: readonly RouteProposal[] }

/** Thứ cần để duyệt một đề xuất: quyền, thứ tự đang lưu để so, và chuyến có đang giữ phương án xếp hàng còn hiệu lực không. */
type ApprovalProps = {
  readonly tripId: string
  readonly canApprove: boolean
  readonly stops: readonly TripStopApiResponse[]
  readonly hasLivePlan: boolean
  readonly onApproved?: () => void
}

export function runsOf(plans: readonly RouteProposal[]): Run[] {
  const runs: { runId: string | null; plans: RouteProposal[] }[] = []
  for (const plan of plans) {
    const run = plan.runId === null ? undefined : runs.find((item) => item.runId === plan.runId)
    if (run) run.plans.push(plan)
    else runs.push({ runId: plan.runId, plans: [plan] })
  }
  const rank = (plan: RouteProposal) => 'ABC'.indexOf(plan.candidateLabel)
  return runs.reverse().map((run) => ({ runId: run.runId, plans: run.plans.toSorted((a, b) => rank(a) - rank(b)) }))
}

/**
 * Thẻ "Phương án tuyến": mỗi lần tối ưu một nhóm đề xuất A · B · C (tuyến của thứ tự tự chốt không nằm ở đây — `proposalsOf`). Chưa duyệt đề
 * xuất nào thì thứ tự điểm giao của chuyến giữ nguyên; việc hỏi trước khi duyệt nằm ở `ApproveRoutePlanButton`. Chưa có đề xuất nào (hay
 * đang đọc lần đầu) thì không có thẻ: nút "Tối ưu tuyến" đã ở khối thứ tự ngay trên.
 */
export function BackendRoutePlansCard({ tripCode, ...approval }: ApprovalProps & { tripCode: string }) {
  const t = useT()
  const query = useBackendRoutePlansQuery(approval.tripId)
  const runs = runsOf(query.data ?? [])
  const history = useRecentHistory(runs, (run) => run.plans.some((plan) => plan.approved))
  if (query.isPending || (query.isSuccess && runs.length === 0)) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t('trips.routePlans.title')}</CardTitle>
      </CardHeader>
      <div className="flex flex-col gap-4 px-5 pb-5">
        {query.isError ? <p role="alert" className="text-small text-danger">{dataErrorMessage(query.error, t)}</p> : null}
        {history.shown.length > 0 ? (
          <FoldMotion open={history.expanded} className="flex flex-col gap-4">
            {history.shown.map((run) => (
              <RunSection key={run.runId ?? run.plans[0]?.id} run={run} tripCode={tripCode} {...approval} />
            ))}
          </FoldMotion>
        ) : null}
        <HistoryToggle hiddenCount={history.hiddenCount} expanded={history.expanded} onToggle={history.toggle} />
      </div>
    </Card>
  )
}

function RunSection({ run, tripCode, ...approval }: ApprovalProps & { run: Run; tripCode: string }) {
  const t = useT()
  const format = useFormat()
  const noteId = useId()
  const outdated = approval.canApprove && isOutdatedRun(run.plans, approval.stops)
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-small font-semibold tabular-nums text-ink-1">{t('trips.routePlans.run', { at: backendDateTimeText(run.plans[0]?.createdAt, format) })}</h3>
        {run.runId && run.plans.length > 1 ? (
          <Button variant="ghost" size="sm" asChild>
            <Link to={`/chuyen/${encodeURIComponent(tripCode)}/so-sanh?tuyen=${encodeURIComponent(run.runId)}`}>
              <Columns2 className="size-4" aria-hidden />{t('trips.routePlans.compare')}
            </Link>
          </Button>
        ) : null}
      </div>
      {outdated ? <p id={noteId} className="m-0 text-small text-ink-3">{t('trips.routePlans.outdated')}</p> : null}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {run.plans.map((plan) => (
          <PlanRow key={plan.id} plan={plan} blockedBy={outdated ? noteId : undefined} {...approval} />
        ))}
      </ul>
    </section>
  )
}

function PlanRow({ plan, canApprove, ...approval }: ApprovalProps & { plan: RouteProposal; blockedBy: string | undefined }) {
  const t = useT()
  const format = useFormat()
  const km = plan.totalDistanceMeters == null ? null : plan.totalDistanceMeters / 1000
  const minutes = plan.totalDurationSeconds == null ? null : Math.round(plan.totalDurationSeconds / 60)
  const objectiveKey = plan.objective === 'SHORTEST' || plan.objective === 'AVOID_CONGESTION' || plan.objective === 'DEADLINE_FIRST'
    ? plan.objective
    : null
  return (
    <li className="flex flex-col gap-2 border-t border-line-soft pt-2 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex min-w-40 flex-1 flex-col">
        <span className="flex flex-wrap items-center gap-2 font-medium text-ink-1">
          {t('trips.routePlans.candidate', { label: plan.candidateLabel })}
          {plan.approved ? <Badge shape="tag" tone="cyan" dot>{t('trips.routePlans.approved')}</Badge> : null}
        </span>
        {objectiveKey ? <span className="text-small text-ink-3">{t(`trips.routePlans.objectives.${objectiveKey}`)}</span> : null}
        {plan.candidateLabel === 'C' && !plan.approved ? (
          <span className="text-small text-ink-3">{t('trips.routePlans.reordered')}</span>
        ) : plan.candidateLabel === 'B' ? (
          <span className="text-small text-ink-3">{t('trips.routePlans.sameOrder')}</span>
        ) : null}
      </div>
      <dl className="flex flex-wrap gap-x-4 gap-y-1 text-small">
        {km == null ? null : (
          <div className="flex gap-1"><dt className="text-ink-3">{t('trips.routePlans.distance')}</dt><dd className="font-mono tabular-nums">{format.decimal(km)} km</dd></div>
        )}
        {minutes == null ? null : (
          <div className="flex gap-1"><dt className="text-ink-3">{t('trips.routePlans.duration')}</dt><dd className="font-mono tabular-nums">{t('trips.routePlan.minutes', { minutes })}</dd></div>
        )}
        {(plan.deadlineMissedCount ?? 0) > 0 ? (
          <dd className="text-warning">{t('trips.routePlans.missed', { count: plan.deadlineMissedCount ?? 0 })}</dd>
        ) : null}
      </dl>
      {canApprove ? <ApproveRoutePlanButton plan={plan} variant="secondary" size="sm" {...approval} /> : null}
      </div>
    </li>
  )
}
