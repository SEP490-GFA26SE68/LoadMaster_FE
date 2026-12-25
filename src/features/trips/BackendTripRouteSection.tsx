import { useMemo } from 'react'
import { useT } from '@/lib/i18n'
import { BackendRoutePlansCard } from './BackendRoutePlansCard'
import { BackendTripRouteCard } from './BackendTripRouteCard'
import { serverStopRows } from './server-stop-rows'
import type { BackendTripDetail } from './trips-backend-api'
import { useBackendActiveRoutePlanQuery } from './useBackendTripQuery'
import { mayHaveLivePlan, type LoadPlanState } from './useLoadPlanState'
import type { ServerRouteOptimizer } from './useServerRouteOptimizer'
import { useStopOrder } from './useStopOrder'

/**
 * Hai thẻ tuyến của Chi tiết chuyến máy chủ — sơ đồ tuyến kèm khối thứ tự, và các đề xuất A · B · C — dùng chung một bản nháp thứ tự:
 * duyệt một đề xuất là đã chọn thứ tự khác, nên bản nháp đang sắp dở được bỏ.
 */
export function BackendTripRouteSection({ tripId, detail, loadPlans, optimizer, canEdit }: {
  /** Mã số của chuyến ở máy chủ. */
  tripId: string
  detail: Pick<BackendTripDetail, 'trip' | 'stops'>
  loadPlans: LoadPlanState
  optimizer: ServerRouteOptimizer
  canEdit: boolean
}) {
  const t = useT()
  const { data: routePlan, isError } = useBackendActiveRoutePlanQuery(tripId)
  const rows = useMemo(() => serverStopRows(detail.stops, t('trips.detail.unnamedStop')), [detail.stops, t])
  const savedIds = useMemo(() => rows.map(({ id }) => id), [rows])
  const order = useStopOrder({ tripId, savedIds, confirmed: detail.trip.status === 'PLANNED', loadPlans, canEdit })
  return (
    <>
      <BackendTripRouteCard detail={detail} rows={rows} order={order} routePlan={routePlan} routePlanFailed={isError} optimizer={optimizer} canEdit={canEdit} />
      <BackendRoutePlansCard
        tripId={tripId}
        tripCode={detail.trip.tripCode}
        canApprove={canEdit && rows.length > 0}
        stops={detail.stops}
        hasLivePlan={mayHaveLivePlan(loadPlans)}
        onApproved={order.reset}
      />
    </>
  )
}
