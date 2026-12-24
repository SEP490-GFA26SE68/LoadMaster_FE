import { Link, useParams, useSearchParams } from 'react-router'
import { RouteMap } from '@/components/map'
import { PageHero } from '@/components/PageHero'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useCan } from '@/features/auth/useCan'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { ApproveRoutePlanButton } from './ApproveRoutePlanButton'
import { isBackendTripEditable } from './backend-trip-edit'
import { routeCompareDepot, routeCompareMapStops, routeComparePath } from './route-compare-map'
import { RoutePlanLateStops } from './RoutePlanLateStops'
import { serverStopRows } from './server-stop-rows'
import type { BackendRoutePlanSummary, BackendTripDetail } from './trips-backend-api'
import { runsOf } from './BackendRoutePlansCard'
import { useBackendRoutePlanLegsQuery, useBackendRoutePlansQuery, useBackendTripIdQuery } from './useBackendTripQuery'
import { useHasLivePlan } from './useHasLivePlan'
import { useBackendTripDetailQuery } from './useTripsQuery'

/**
 * So sánh ba phương án tuyến A · B · C (`?tuyen=<runId>`). A/B cùng thứ tự điểm; C có thể đổi theo hạn.
 * Mỗi thẻ có bản đồ tuyến của chính phương án đó (chặng `GET /api/route-plans/{id}/legs`, điểm theo `orderedStops`)
 * giống So sánh xếp hàng có ảnh 3D từng phương án. Duyệt chỉ có với người sửa được chuyến và khi kho chưa bắt đầu soạn hàng; đề xuất
 * đổi thứ tự điểm giao đang lưu thì hỏi một lần rồi mới duyệt (`ApproveRoutePlanButton`).
 */
export function BackendRouteComparePage() {
  const { tripId: tripParam = '' } = useParams()
  const [searchParams] = useSearchParams()
  const runId = searchParams.get('tuyen')
  const t = useT()
  const resolved = useBackendTripIdQuery(tripParam)
  const tripId = resolved.data ?? ''
  const query = useBackendRoutePlansQuery(tripId)
  const detail = useBackendTripDetailQuery(tripId)
  const run = runsOf(query.data ?? []).find((item) => item.runId === runId) ?? runsOf(query.data ?? [])[0]
  const loading = resolved.isPending || query.isPending
  const error = resolved.error ?? query.error
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <PageHero
        title={t('trips.routePlans.title')}
        crumbs={[{ label: t('nav.trips'), to: '/chuyen' }, { label: tripParam, to: `/chuyen/${encodeURIComponent(tripParam)}`, mono: true }]}
        description={t('trips.routePlans.compareDescription')}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-shell py-6">
        {loading ? <div role="status" className="grid place-items-center py-12"><Spinner /></div>
          : error ? <p role="alert" className="text-body text-danger">{dataErrorMessage(error, t)}</p>
            : !run || run.plans.length === 0 ? <p className="text-body text-ink-2">{t('trips.routePlans.empty')}</p>
              : (
                <div className="grid gap-4 lg:grid-cols-3">
                  {run.plans.map((plan) => (
                    <PlanCard key={plan.id} plan={plan} tripId={tripId} tripParam={tripParam} detail={detail.data} detailPending={detail.isPending} />
                  ))}
                </div>
              )}
      </div>
    </div>
  )
}

function PlanCard({ plan, tripId, tripParam, detail, detailPending }: {
  plan: BackendRoutePlanSummary
  tripId: string
  tripParam: string
  detail: BackendTripDetail | undefined
  detailPending: boolean
}) {
  const t = useT()
  const format = useFormat()
  const can = useCan()
  const hasLivePlan = useHasLivePlan(tripId, detail?.trip.status)
  const canApprove = can('trips.edit') && can('routes.optimize') && (detail === undefined || isBackendTripEditable(detail.trip.status))
  const stopNames = new Map(serverStopRows(detail?.stops ?? [], t('trips.detail.unnamedStop')).map((stop) => [stop.id, stop.name]))
  const order = (plan.orderedStops ?? []).flatMap((id) => stopNames.get(String(id)) ?? [])
  const name = plan.candidateLabel
    ? t('trips.routePlans.candidate', { label: plan.candidateLabel })
    : t('trips.routePlans.unlabeled', { id: plan.id })
  const km = plan.totalDistanceMeters == null ? null : plan.totalDistanceMeters / 1000
  const minutes = plan.totalDurationSeconds == null ? null : Math.round(plan.totalDurationSeconds / 60)
  const objectiveKey = plan.objective === 'SHORTEST' || plan.objective === 'AVOID_CONGESTION' || plan.objective === 'DEADLINE_FIRST'
    ? plan.objective
    : null
  return (
    <Card data-plan-card={plan.id} className="flex flex-col gap-3 p-5">
      <header className="flex flex-col gap-1">
        <h2 className="flex flex-wrap items-center gap-2 font-display text-h3 font-[650] text-ink-strong">
          {name}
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
        <ApproveRoutePlanButton className="mt-auto" tripId={tripId} plan={plan} stops={detail?.stops ?? []} hasLivePlan={hasLivePlan} disabled={detailPending} />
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
  plan: BackendRoutePlanSummary
  detail: BackendTripDetail | undefined
  detailPending: boolean
}) {
  const t = useT()
  const legs = useBackendRoutePlanLegsQuery(plan.id)
  const label = plan.candidateLabel ?? String(plan.id)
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
