import { Columns2, Route } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import type { BackendRoutePlanSummary } from './trips-backend-api'
import { useBackendRoutePlansQuery } from './useBackendTripQuery'
import { useApproveBackendRoutePlanMutation } from './useTripsQuery'

type Run = { readonly runId: string | null; readonly plans: readonly BackendRoutePlanSummary[] }

export function runsOf(plans: readonly BackendRoutePlanSummary[]): Run[] {
  const runs: { runId: string | null; plans: BackendRoutePlanSummary[] }[] = []
  for (const plan of plans) {
    const run = plan.runId === null ? undefined : runs.find((item) => item.runId === plan.runId)
    if (run) run.plans.push(plan)
    else runs.push({ runId: plan.runId, plans: [plan] })
  }
  const rank = (plan: BackendRoutePlanSummary) => (plan.candidateLabel === null ? 3 : 'ABC'.indexOf(plan.candidateLabel))
  return runs.reverse().map((run) => ({ runId: run.runId, plans: run.plans.toSorted((a, b) => rank(a) - rank(b)) }))
}

/**
 * Thẻ "Phương án tuyến" (`GET /api/trips/{id}/route-plans`): mỗi lần tối ưu một nhóm A · B · C.
 * A/B cùng thứ tự điểm; C có thể đổi theo hạn. Duyệt một phương án mới áp lên chuyến.
 */
export function BackendRoutePlansCard({ tripId, tripCode, canApprove }: {
  tripId: string
  tripCode: string
  canApprove: boolean
}) {
  const t = useT()
  const query = useBackendRoutePlansQuery(tripId)
  const runs = runsOf(query.data ?? [])
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">{t('trips.routePlans.title')}</CardTitle>
      </CardHeader>
      <div className="flex flex-col gap-4 px-5 pb-5">
        {query.isPending ? <Spinner /> : null}
        {query.isError ? <p role="alert" className="text-small text-danger">{dataErrorMessage(query.error, t)}</p> : null}
        {query.isSuccess && runs.length === 0 ? <p className="text-small text-ink-3">{t('trips.routePlans.empty')}</p> : null}
        {runs.map((run) => (
          <RunSection key={run.runId ?? run.plans[0]?.id} run={run} tripId={tripId} tripCode={tripCode} canApprove={canApprove} />
        ))}
      </div>
    </Card>
  )
}

function RunSection({ run, tripId, tripCode, canApprove }: {
  run: Run
  tripId: string
  tripCode: string
  canApprove: boolean
}) {
  const t = useT()
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-mono text-caption text-ink-2">{t('trips.routePlans.run', { id: run.runId?.slice(0, 8) ?? '—' })}</h3>
        {run.runId && run.plans.length > 1 ? (
          <Button variant="ghost" size="sm" asChild>
            <Link to={`/chuyen/${encodeURIComponent(tripCode)}/so-sanh?tuyen=${encodeURIComponent(run.runId)}`}>
              <Columns2 className="size-4" aria-hidden />{t('trips.routePlans.compare')}
            </Link>
          </Button>
        ) : null}
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {run.plans.map((plan) => (
          <PlanRow key={plan.id} plan={plan} tripId={tripId} canApprove={canApprove} />
        ))}
      </ul>
    </section>
  )
}

function PlanRow({ plan, tripId, canApprove }: {
  plan: BackendRoutePlanSummary
  tripId: string
  canApprove: boolean
}) {
  const t = useT()
  const format = useFormat()
  const approve = useApproveBackendRoutePlanMutation(tripId)
  const name = plan.candidateLabel
    ? t('trips.routePlans.candidate', { label: plan.candidateLabel })
    : t('trips.routePlans.unlabeled', { id: plan.id })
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
          {name}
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
      {canApprove && !plan.approved && plan.candidateLabel ? (
        <Button
          variant="secondary"
          size="sm"
          loading={approve.isPending}
          disabled={approve.isPending}
          onClick={() => approve.mutate(plan.id, {
            onSuccess: () => toast.success(t('trips.routePlans.approvedToast', { label: plan.candidateLabel ?? '' })),
            onError: (error) => toast.error(dataErrorMessage(error, t)),
          })}
        >
          <Route className="size-4" aria-hidden />{t('trips.routePlans.approve')}
        </Button>
      ) : null}
      </div>
    </li>
  )
}
