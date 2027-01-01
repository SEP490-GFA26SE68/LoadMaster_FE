import { useId } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Banner } from '@/components/Banner'
import { RouteMap } from '@/components/map'
import { PageHero } from '@/components/PageHero'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useCan } from '@/features/auth/useCan'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { ApproveRoutePlanButton } from './ApproveRoutePlanButton'
import { PlanCompareSkeleton } from './PlanCompareSkeleton'
import { isBackendTripEditable } from './backend-trip-edit'
import { routeCompareDepot, routeCompareMapStops, routeComparePath } from './route-compare-map'
import { isOutdatedRun, type RouteProposal } from './route-proposals'
import { RoutePlanLateStops } from './RoutePlanLateStops'
import { serverStopRows } from './server-stop-rows'
import type { BackendTripDetail } from './trips-backend-api'
import { runsOf } from './BackendRoutePlansCard'
import { useBackendRoutePlanLegsQuery, useBackendRoutePlansQuery, useBackendTripIdQuery } from './useBackendTripQuery'
import { mayHaveLivePlan, useLoadPlanState } from './useLoadPlanState'
import { useBackendTripDetailQuery } from './useTripsQuery'

/**
 * So sánh ba phương án tuyến A · B · C (`?tuyen=<runId>`). A/B cùng thứ tự điểm; C có thể đổi theo hạn.
 * Mỗi thẻ có bản đồ tuyến của chính phương án đó (chặng `GET /api/route-plans/{id}/legs`, điểm theo `orderedStops`)
 * giống So sánh xếp hàng có ảnh 3D từng phương án. Duyệt chỉ có với người sửa được chuyến và khi kho chưa bắt đầu soạn hàng; cần hỏi trước
 * thì `ApproveRoutePlanButton` hỏi. Chưa đọc được điểm giao của chuyến, hay điểm giao đã khác lúc tối ưu, thì mọi nút duyệt mờ kèm một câu.
 */
export function BackendRouteComparePage() {
  const { tripId: tripParam = '' } = useParams()
  const [searchParams] = useSearchParams()
  const runId = searchParams.get('tuyen')
  const t = useT()
  const can = useCan()
  const noteId = useId()
  const resolved = useBackendTripIdQuery(tripParam)
  const tripId = resolved.data ?? ''
  const query = useBackendRoutePlansQuery(tripId)
  const detail = useBackendTripDetailQuery(tripId)
  const hasLivePlan = mayHaveLivePlan(useLoadPlanState(tripId))
  const runs = runsOf(query.data ?? [])
  const run = runs.find((item) => item.runId === runId) ?? runs[0]
  const loading = resolved.isPending || query.isPending
  const error = resolved.error ?? query.error
  const canApprove = can('trips.edit') && can('routes.optimize') && (detail.data === undefined || isBackendTripEditable(detail.data.trip.status))
  const unread = detail.isError && detail.data === undefined
  const outdated = canApprove && run !== undefined && isOutdatedRun(run.plans, detail.data?.stops)
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <PageHero
        title={t('trips.routePlans.title')}
        crumbs={[{ label: t('nav.trips'), to: '/chuyen' }, { label: tripParam, to: `/chuyen/${encodeURIComponent(tripParam)}`, mono: true }]}
        description={t('trips.routePlans.compareDescription')}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-shell py-6">
        {loading ? <PlanCompareSkeleton kind="routes" />
          : error ? <p role="alert" className="text-body text-danger">{dataErrorMessage(error, t)}</p>
            : !run || run.plans.length === 0 ? <p className="text-body text-ink-2">{t(canApprove ? 'trips.routePlans.empty' : 'trips.routePlans.emptyView')}</p>
              : (
                <div className="flex flex-col gap-4">
                  {unread ? <p id={noteId} role="alert" className="m-0 text-body text-danger">{dataErrorMessage(detail.error, t)}</p> : null}
                  {outdated ? <Banner tone="warning"><span id={noteId}>{t('trips.routePlans.outdated')}</span></Banner> : null}
                  <div className="grid gap-4 lg:grid-cols-3">
                    {run.plans.map((plan) => (
                      <PlanCard
                        key={plan.id}
                        plan={plan}
                        tripId={tripId}
                        tripParam={tripParam}
                        detail={detail.data}
                        detailPending={detail.isPending}
                        canApprove={canApprove}
                        hasLivePlan={hasLivePlan}
                        blockedBy={unread || outdated ? noteId : undefined}
                      />
                    ))}
                  </div>
                </div>
              )}
      </div>
    </div>
  )
}

function PlanCard({ plan, tripId, tripParam, detail, detailPending, canApprove, hasLivePlan, blockedBy }: {
  plan: RouteProposal
  tripId: string
  tripParam: string
  detail: BackendTripDetail | undefined
  detailPending: boolean
  canApprove: boolean
  hasLivePlan: boolean
  /** Mã `id` của câu nói vì sao chưa duyệt được. */
  blockedBy: string | undefined
}) {
  const t = useT()
  const format = useFormat()
  const stopNames = new Map(serverStopRows(detail?.stops ?? [], t('trips.detail.unnamedStop')).map((stop) => [stop.id, stop.name]))
  const order = (plan.orderedStops ?? []).flatMap((id) => stopNames.get(String(id)) ?? [])
  const km = plan.totalDistanceMeters == null ? null : plan.totalDistanceMeters / 1000
  const minutes = plan.totalDurationSeconds == null ? null : Math.round(plan.totalDurationSeconds / 60)
  const objectiveKey = plan.objective === 'SHORTEST' || plan.objective === 'AVOID_CONGESTION' || plan.objective === 'DEADLINE_FIRST'
    ? plan.objective
    : null
  return (
    <Card data-plan-card={plan.id} className="flex flex-col gap-3 p-5">
      <header className="flex flex-col gap-1">
        <h2 className="flex flex-wrap items-center gap-2 font-display text-h3 font-[650] text-ink-strong">
          {t('trips.routePlans.candidate', { label: plan.candidateLabel })}
          {plan.approved ? <Badge shape="tag" tone="cyan" dot>{t('trips.routePlans.approved')}</Badge> : null}
        </h2>
        {objectiveKey ? <p className="text-small text-ink-2">{t(`trips.routePlans.objectives.${objectiveKey}`)}</p> : null}
      </header>
      <PlanMap plan={plan} detail={detail} detailPending={detailPending} />
      <dl className="flex flex-col border-t border-line-soft text-small">
        {km == null ? null : (
          <div className="flex items-center justify-between gap-3 border-b border-line-soft py-2">
            <dt className="text-ink-2">{t('trips.routePlans.distance')}</dt>
            <dd className="font-mono tabular-nums">{format.decimal(km)} km</dd>
          </div>
        )}
        {minutes == null ? null : (
          <div className="flex items-center justify-between gap-3 border-b border-line-soft py-2">
            <dt className="text-ink-2">{t('trips.routePlans.duration')}</dt>
            <dd className="font-mono tabular-nums">{t('trips.routePlan.minutes', { minutes })}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 border-b border-line-soft py-2">
          <dt className="text-ink-2">{t('trips.routePlans.missed', { count: plan.deadlineMissedCount ?? 0 })}</dt>
          <dd className="font-mono tabular-nums text-warning">{format.integer(plan.deadlineMissedCount ?? 0)}</dd>
        </div>
        {(plan.lateStops?.length ?? 0) > 0 ? (
          <div className="border-b border-line-soft py-2">
            <RoutePlanLateStops plan={plan} stops={detail?.stops ?? []} />
          </div>
        ) : null}
        <div className="flex flex-col gap-1 py-2">
          <dt className="text-ink-2">{t('trips.routePlans.stops')}</dt>
          <dd className="text-ink-1">{order.join(' → ') || '—'}</dd>
        </div>
      </dl>
      {canApprove ? (
        <ApproveRoutePlanButton
          className="mt-auto"
          tripId={tripId}
          plan={plan}
          stops={detail?.stops ?? []}
          hasLivePlan={hasLivePlan}
          blockedBy={blockedBy}
          disabled={detailPending}
        />
      ) : null}
      {plan.approved ? (
        <Button variant="secondary" className="mt-auto" asChild>
          <Link to={`/chuyen/${encodeURIComponent(tripParam)}`}>{t('serverPlans.setup.backToTrip')}</Link>
        </Button>
      ) : null}
    </Card>
  )
}

function PlanMap({ plan, detail, detailPending }: {
  plan: RouteProposal
  detail: BackendTripDetail | undefined
  detailPending: boolean
}) {
  const t = useT()
  const legs = useBackendRoutePlanLegsQuery(plan.id)
  const label = plan.candidateLabel
  const depot = routeCompareDepot(detail?.trip)
  const stops = routeCompareMapStops(detail?.stops ?? [], plan.orderedStops)
  if (detailPending || legs.isPending) {
    return (
      <div data-plan-map={plan.id} role="status" aria-label={t('trips.routePlans.mapLoading', { label })} className="grid h-48 place-items-center overflow-hidden rounded-md border border-border bg-n-100">
        <Spinner />
      </div>
    )
  }
  if (depot == null && stops.length === 0) return <div data-plan-map={plan.id} />
  return (
    <div data-plan-map={plan.id}>
      <RouteMap
        label={t('trips.routePlans.map', { label })}
        className="h-48"
        depot={depot}
        stops={stops}
        path={routeComparePath(legs.data)}
      />
    </div>
  )
}
