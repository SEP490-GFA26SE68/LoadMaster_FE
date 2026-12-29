import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Banner } from '@/components/Banner'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { useCan } from '@/features/auth/useCan'
import { BackendLoadPlansCard } from '@/features/optimization/BackendLoadPlansCard'
import { usePreloadPlanner } from '@/features/viewer3d/usePreloadPlanner'
import { isTransientApiError } from '@/lib/api-client'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { BackendRequirementAssignDialog } from './BackendRequirementAssignDialog'
import { BackendTripHeader } from './BackendTripHeader'
import { BackendTripOperationsCard } from './BackendTripOperationsCard'
import { BackendTripPlanCard } from './BackendTripPlanCard'
import { BackendTripRouteSection } from './BackendTripRouteSection'
import { isEditableStatus } from './BackendTripWriteActions'
import { TripDetailSkeleton, TripMetaSkeleton, TripStepsSkeleton } from './TripDetailSkeleton'
import { TripVehicleSuggestionCard } from './TripVehicleSuggestionCard'
import { canHaveDeliveryProof } from './delivery-proof-api'
import { DeliveryProofCard } from './DeliveryProofCard'
import { SERVER_MANUAL_CONFIRMS } from './manual-confirm-backend-api'
import { ManualConfirmCard } from './ManualConfirmCard'
import { TripClaimsCard } from './TripClaimsCard'
import { MissingPackagesCard } from './MissingPackagesCard'
import { SERVER_SHORTAGES } from './shortage-backend-api'
import { isLiveTripStatus } from './live-trip-refresh'
import { useBackendTripIdQuery } from './useBackendTripQuery'
import { useLoadPlanState } from './useLoadPlanState'
import { useServerRouteOptimizer } from './useServerRouteOptimizer'
import { useBackendTripDetailQuery } from './useTripsQuery'

/**
 * Chi tiết chuyến khi nhóm `trips` nối backend (bản của nhóm). Cột chính: phương án xếp hàng đang dùng, rồi thứ tự điểm giao cạnh bản đồ
 * (giữ nguyên, tự sắp, hoặc duyệt một đề xuất tối ưu tuyến A · B · C — `BackendTripRouteSection`). Cột phụ: việc cần người điều phối
 * quyết, hàng và xe, các lần tối ưu; màn hẹp thì việc cần làm đứng trước. Mỗi số liệu một chỗ, thẻ không có gì để nói thì không hiện. Nút
 * chính theo bước nằm ở dải tiêu đề (`BackendTripHeader`). Mã trên URL là mã số của máy chủ; liên kết theo mã chuyến (Giám sát, nhật ký)
 * được đổi sang mã số trước (`resolveBackendTripId`).
 */
export function BackendTripDetailPage() {
  usePreloadPlanner()
  const { tripId = '' } = useParams()
  const t = useT()
  const resolved = useBackendTripIdQuery(tripId)
  if (resolved.isPending) {
    return <BackendTripLoading />
  }
  if (resolved.isError) {
    return (
      <div className="flex flex-col items-start gap-3 px-shell py-8">
        <p role="alert" className="text-body text-danger">{dataErrorMessage(resolved.error, t)}</p>
        <Button variant="secondary" asChild>
          <Link to="/chuyen">{t('common.backToTrips')}</Link>
        </Button>
      </div>
    )
  }
  return <BackendTripDetail tripId={resolved.data} />
}

/** Chuyến đang đọc: dải trời có đường về danh sách ngay, thân là khung cùng lưới với màn thật. Một khung cho cả hai lượt đọc nối nhau. */
function BackendTripLoading() {
  const t = useT()
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <PageHero crumbs={[{ label: t('trips.list.title'), to: '/chuyen' }]} title={t('trips.detail.loading')} description={<TripMetaSkeleton />}>
        <div className="pt-3 pb-5"><TripStepsSkeleton /></div>
      </PageHero>
      <TripDetailSkeleton />
    </div>
  )
}

function BackendTripDetail({ tripId }: { tripId: string }) {
  const t = useT()
  const can = useCan()

  const [assigning, setAssigning] = useState(false)
  const optimizer = useServerRouteOptimizer(tripId)
  const query = useBackendTripDetailQuery(tripId)
  const loadPlans = useLoadPlanState(tripId)

  if (query.isPending) {
    return <BackendTripLoading />
  }

  // Lượt đọc lại hỏng tạm thời (mất mạng, máy chủ 5xx) không xoá chuyến đang xem, nhất là bản nháp thứ tự điểm giao đang sắp dở
  const outdated = query.isError && query.data !== undefined && isTransientApiError(query.error)
  if (!query.data || (query.isError && !outdated)) {
    return (
      <div className="flex flex-col items-start gap-3 px-shell py-8">
        <p role="alert" className="text-body text-danger">
          {dataErrorMessage(query.error, t)}
        </p>
        <Button variant="secondary" asChild>
          <Link to="/chuyen">{t('common.backToTrips')}</Link>
        </Button>
      </div>
    )
  }

  const { trip, stops } = query.data
  const live = isLiveTripStatus(trip.status)
  const canAssign =
    can('trips.edit') &&
    trip.status === 'DRAFT'
  // Chốt hay đổi thứ tự điểm giao, tối ưu tuyến, duyệt đề xuất tuyến: cùng quyền, chỉ khi kho chưa bắt đầu soạn hàng
  const canEditOrder = can('trips.edit') && can('routes.optimize') && isEditableStatus(trip.status)
  // Sửa, huỷ, gỡ yêu cầu giao: máy chủ kiểm lại vai trò và trạng thái; màn chỉ hiện việc làm được
  const canWrite = can('trips.edit')
  const canRemoveRequirement = canWrite && isEditableStatus(trip.status)

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <BackendTripHeader trip={trip} stopCount={stops.length} loadingCompleted={query.data.loadingCompleted} onAssign={() => setAssigning(true)} />

      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-shell pt-6 pb-8">
        <div className="flex flex-col gap-4">

          {outdated ? <Banner tone="warning">{t('trips.detail.outdated')}</Banner> : null}

          {optimizer.pending ? (
            <Banner tone={optimizer.retrying ? 'warning' : 'info'} role={optimizer.retrying ? 'alert' : 'status'}>
              {t(optimizer.retrying ? 'trips.optimization.retrying' : 'trips.optimization.accepted')}
            </Banner>
          ) : null}

          {trip.status === 'CANCELLED' && trip.cancelReason ? (
            <Banner tone="warning">
              {t('trips.server.cancelReason', { reason: trip.cancelReason })}
              {typeof trip.cancelReturnedCount === 'number' ? <> {t('trips.server.cancelReturned', { count: trip.cancelReturnedCount })}</> : null}
            </Banner>
          ) : null}

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_23rem] xl:grid-rows-[auto_1fr]">
            <div className="flex min-w-0 flex-col gap-4 empty:hidden xl:col-start-2">
              {trip.driverId === null && (trip.status === 'DRAFT' || trip.status === 'PLANNED') ? <TripClaimsCard tripId={tripId} /> : null}
              {SERVER_MANUAL_CONFIRMS ? <ManualConfirmCard tripId={tripId} server live={live} /> : null}
              {SERVER_SHORTAGES ? <MissingPackagesCard tripId={tripId} server live={live} /> : null}
            </div>

            <div className="flex min-w-0 flex-col gap-4 xl:col-start-1 xl:row-span-2 xl:row-start-1">
              <BackendTripPlanCard tripId={tripId} tripCode={trip.tripCode} />
              <BackendTripRouteSection
                tripId={tripId}
                detail={query.data}
                loadPlans={loadPlans}
                optimizer={optimizer}
                canEdit={canEditOrder}
                canRemove={canRemoveRequirement}
                onAssign={canAssign ? () => setAssigning(true) : undefined}
              />
              {canHaveDeliveryProof(trip.status) ? <DeliveryProofCard tripId={tripId} live={live} /> : null}
            </div>

            <div className="flex min-w-0 flex-col gap-4 xl:col-start-2">
              <BackendTripOperationsCard trip={trip} />
              {/* Gợi ý xe theo hàng hiện có (Review 3 giai đoạn 5): chuyến Nháp / Đã lập kế hoạch đã có điểm giao */}
              {canRemoveRequirement && stops.length > 0 ? <TripVehicleSuggestionCard tripId={tripId} /> : null}
              {/* Lối vào Thiết lập tối ưu chỉ ở đầu màn (`BackendTripHeader`): thẻ này là lịch sử */}
              <BackendLoadPlansCard tripId={tripId} tripCode={trip.tripCode} />
            </div>
          </div>
        </div>
      </div>

      {canAssign ? (
        <BackendRequirementAssignDialog
          open={assigning}
          onOpenChange={setAssigning}
          tripId={tripId}
        />
      ) : null}
    </div>
  )
}

