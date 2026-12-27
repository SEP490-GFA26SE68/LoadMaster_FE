import { useMemo } from 'react'
import { useT } from '@/lib/i18n'
import { isBackendTripEditable } from './backend-trip-edit'
import { BackendRoutePlansCard } from './BackendRoutePlansCard'
import { BackendTripRouteCard } from './BackendTripRouteCard'
import { serverStopRows } from './server-stop-rows'
import type { BackendTripDetail } from './trips-backend-api'
import { useBackendActiveRoutePlanQuery } from './useBackendTripQuery'
import { mayHaveLivePlan, type LoadPlanState } from './useLoadPlanState'
import type { ServerRouteOptimizer } from './useServerRouteOptimizer'
import { useStopOrder, type StopOrderLock } from './useStopOrder'

/** Vì sao thứ tự điểm giao hết sửa được, theo trạng thái chuyến vừa đọc. */
const lockOf = (status: BackendTripDetail['trip']['status']): StopOrderLock | null => {
  if (isBackendTripEditable(status)) return null
  if (status === 'LOADING') return 'warehouse'
  return status === 'CANCELLED' ? 'cancelled' : 'other'
}

/**
 * Hai thẻ tuyến của Chi tiết chuyến máy chủ — sơ đồ tuyến kèm khối thứ tự, và các đề xuất A · B · C — dùng chung một bản nháp thứ tự:
 * duyệt một đề xuất là đã chọn thứ tự khác, nên bản nháp đang sắp dở được bỏ.
 */
export function BackendTripRouteSection({ tripId, detail, loadPlans, optimizer, canEdit, canRemove, onAssign }: {
  /** Mã số của chuyến ở máy chủ. */
  tripId: string
  detail: Pick<BackendTripDetail, 'trip' | 'stops'>
  loadPlans: LoadPlanState
  optimizer: ServerRouteOptimizer
  canEdit: boolean
  canRemove: boolean
  onAssign?: () => void
}) {
  const t = useT()
  const { data: routePlan, isError } = useBackendActiveRoutePlanQuery(tripId)
  const rows = useMemo(() => serverStopRows(detail.stops, t('trips.detail.unnamedStop')), [detail.stops, t])
  const savedIds = useMemo(() => rows.map(({ id }) => id), [rows])
  const order = useStopOrder({ tripId, savedIds, confirmed: detail.trip.status === 'PLANNED', loadPlans, canEdit, lock: lockOf(detail.trip.status) })
  return (
    <>
      <BackendTripRouteCard detail={detail} rows={rows} order={order} routePlan={routePlan} routePlanFailed={isError} optimizer={optimizer} canEdit={canEdit} canRemove={canRemove} onAssign={onAssign} />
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
