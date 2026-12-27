import { useState } from 'react'
import { FileText, PackageOpen, Plus, Printer } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { Banner } from '@/components/Banner'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useCan } from '@/features/auth/useCan'
import { tripLabelsPath } from '@/features/package-pool/backend/packages-list'
import { BackendLoadPlansCard } from '@/features/optimization/BackendLoadPlansCard'
import { usePreloadPlanner } from '@/features/viewer3d/usePreloadPlanner'
import { isTransientApiError } from '@/lib/api-client'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { BackendRequirementAssignDialog } from './BackendRequirementAssignDialog'
import { backendDateTimeText } from './backend-date-text'
import { BackendTripRouteSection } from './BackendTripRouteSection'
import { BackendTripStopItem } from './BackendTripStopItem'
import { BackendTripWriteActions, isEditableStatus, RemoveAllRequirementsButton, RemoveRequirementButton } from './BackendTripWriteActions'
import { TripVehicleSuggestionCard } from './TripVehicleSuggestionCard'
import { canHaveDeliveryProof } from './delivery-proof-api'
import { DeliveryProofCard } from './DeliveryProofCard'
import { SERVER_MANUAL_CONFIRMS } from './manual-confirm-backend-api'
import { ManualConfirmCard } from './ManualConfirmCard'
import { TripClaimsCard } from './TripClaimsCard'
import { MissingPackagesCard } from './MissingPackagesCard'
import { SERVER_SHORTAGES } from './shortage-backend-api'
import { RealTripDetailHeader } from './TripDetailHeader'
import { isLiveTripStatus } from './live-trip-refresh'
import { useBackendTripIdQuery } from './useBackendTripQuery'
import { mayHaveLivePlan, useLoadPlanState } from './useLoadPlanState'
import { useServerRouteOptimizer } from './useServerRouteOptimizer'
import { useBackendTripDetailQuery } from './useTripsQuery'

/**
 * Chi tiết chuyến khi nhóm `trips` nối backend (bản của nhóm): thông tin vận hành, thứ tự điểm giao (giữ nguyên, tự sắp, hoặc duyệt một
 * đề xuất tối ưu tuyến A · B · C — `BackendTripRouteSection`), bản đồ, điểm giao kèm giờ đến dự kiến và mức hạn khi có tuyến, và đưa yêu
 * cầu giao vào chuyến Nháp. Một nút chính theo bước: đưa yêu cầu vào chuyến → chốt thứ tự → tối ưu xếp hàng. Mã trên URL là mã số của
 * máy chủ; liên kết theo mã chuyến (Giám sát, nhật ký) được đổi sang mã số trước (`resolveBackendTripId`).
 */
export function BackendTripDetailPage() {
  usePreloadPlanner()
  const { tripId = '' } = useParams()
  const t = useT()
  const resolved = useBackendTripIdQuery(tripId)
  if (resolved.isPending) {
    return (
      <div role="status" aria-label={t('trips.detail.loading')} className="grid flex-1 place-items-center">
        <Spinner />
      </div>
    )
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

function BackendTripDetail({ tripId }: { tripId: string }) {
  const t = useT()
  const format = useFormat()
  const can = useCan()

  const [assigning, setAssigning] = useState(false)
  const optimizer = useServerRouteOptimizer(tripId)
  const query = useBackendTripDetailQuery(tripId)
  const loadPlans = useLoadPlanState(tripId)

  if (query.isPending) {
    return (
      <div
        role="status"
        aria-label={t('trips.detail.loading')}
        className="grid flex-1 place-items-center"
      >
        <Spinner />
      </div>
    )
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
  // Sửa, huỷ, gỡ yêu cầu giao, chạy tối ưu xếp hàng: máy chủ kiểm lại vai trò và trạng thái; màn chỉ hiện việc làm được
  const canWrite = can('trips.edit')
  const canRemoveRequirement = canWrite && isEditableStatus(trip.status)
  const canOptimizeLoading = can('optimization.run') && isEditableStatus(trip.status) && stops.length > 0
  // Báo cáo chuyến: chuyến đã giao, hoặc bị huỷ lúc đang vận chuyển — mọi người xem được chuyến (như bản kho mẫu)
  const canReport = trip.status === 'DELIVERED' || (trip.status === 'CANCELLED' && trip.cancelledFromStatus === 'IN_TRANSIT')
  // Nhãn QR mọi kiện của chuyến (`GET /api/packages/export/labels/trip/{mã chuyến}`): chuyến có điểm giao là có kiện để in
  const canPrintLabels = can('labels.print') && trip.status !== 'CANCELLED' && stops.length > 0

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <RealTripDetailHeader tripId={tripId} />

      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden px-shell pt-6 pb-8">
        <div className="flex flex-col gap-4">

          {outdated ? <Banner tone="warning">{t('trips.detail.outdated')}</Banner> : null}

          {optimizer.pending ? (
            <Banner tone={optimizer.retrying ? 'warning' : 'info'} role={optimizer.retrying ? 'alert' : 'status'}>
              {t(optimizer.retrying ? 'trips.optimization.retrying' : 'trips.optimization.accepted')}
            </Banner>
          ) : null}

          {canReport || canPrintLabels || canWrite ? (
            <div className="flex flex-wrap items-center justify-end gap-3">
              {canReport ? (
                <Button variant="secondary" asChild>
                  <Link to={`/chuyen/${encodeURIComponent(trip.tripCode)}/bao-cao`}>
                    <FileText className="size-4" aria-hidden />
                    {t('tripReport.title')}
                  </Link>
                </Button>
              ) : null}
              {canPrintLabels ? (
                <Button variant="secondary" asChild>
                  <Link to={tripLabelsPath(trip.tripCode)}>
                    <Printer className="size-4" aria-hidden />
                    {t('trips.packages.printLabels')}
                  </Link>
                </Button>
              ) : null}
              {canWrite ? <BackendTripWriteActions trip={trip} /> : null}
            </div>
          ) : null}

          {trip.status === 'CANCELLED' && trip.cancelReason ? (
            <Banner tone="warning">
              {t('trips.server.cancelReason', { reason: trip.cancelReason })}
              {typeof trip.cancelReturnedCount === 'number' ? <> {t('trips.server.cancelReturned', { count: trip.cancelReturnedCount })}</> : null}
            </Banner>
          ) : null}


          {SERVER_MANUAL_CONFIRMS ? <ManualConfirmCard tripId={tripId} server live={live} /> : null}
          {trip.driverId === null && (trip.status === 'DRAFT' || trip.status === 'PLANNED') ? <TripClaimsCard tripId={tripId} /> : null}
          {SERVER_SHORTAGES ? <MissingPackagesCard tripId={tripId} server live={live} /> : null}
          {canHaveDeliveryProof(trip.status) ? <DeliveryProofCard tripId={tripId} live={live} /> : null}
          {/* Gợi ý xe theo hàng hiện có (Review 3 giai đoạn 5): chuyến Nháp / Đã lập kế hoạch đã có điểm giao */}
          {canRemoveRequirement && stops.length > 0 ? <TripVehicleSuggestionCard tripId={tripId} /> : null}

          <BackendTripRouteSection tripId={tripId} detail={query.data} loadPlans={loadPlans} optimizer={optimizer} canEdit={canEditOrder} />

          <BackendLoadPlansCard
            tripId={tripId}
            tripCode={trip.tripCode}
            action={canOptimizeLoading ? (
              <Button type="button" variant={trip.status === 'PLANNED' && !mayHaveLivePlan(loadPlans) ? 'primary' : 'secondary'} size="sm" asChild>
                <Link to={`/chuyen/${encodeURIComponent(trip.tripCode)}/toi-uu`}>
                  <PackageOpen className="size-4" />
                  {t('trips.loadingOptimization.run')}
                </Link>
              </Button>
            ) : null}
          />


          <section className="rounded-xl border border-border bg-bg p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-ink-strong">
                {t('trips.server.operations')}
              </h2>

              <StatusBadge status={trip.status} />
            </div>

            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="mb-1 text-xs text-text-2">{t('trips.server.tripCode')}</dt>
                <dd className="break-all font-mono text-sm font-semibold">
                  {trip.tripCode}
                </dd>
              </div>

              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="mb-1 text-xs text-text-2">{t('trips.server.vehicle')}</dt>
                <dd className="text-sm font-medium">
                  {trip.vehicleName}
                </dd>
                <dd className="mt-1 font-mono text-xs text-text-2">
                  {trip.licensePlate}
                </dd>
              </div>

              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="mb-1 text-xs text-text-2">{t('trips.server.driver')}</dt>
                <dd className="text-sm font-medium">
                  {trip.driverName ?? t('trips.detail.noDriver')}
                </dd>
              </div>

              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="mb-1 text-xs text-text-2">{t('trips.server.departure')}</dt>
                <dd className="text-sm font-medium tabular-nums">
                  {backendDateTimeText(trip.departureTime, format)}
                </dd>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 sm:col-span-2">
                <dt className="mb-1 text-xs text-text-2">{t('trips.server.depot')}</dt>
                <dd className="text-sm font-medium">
                  {trip.originName}
                </dd>
                {trip.originAddress ? (
                  <dd className="mt-1 text-xs text-text-2">
                    {trip.originAddress}
                  </dd>
                ) : null}
              </div>
            </dl>
          </section>

          <section className="rounded-lg border border-border bg-bg p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">
                  {t('trips.detail.deliveryStops')}
                </h2>

                <p className="mt-1 text-sm text-text-2">
                  {stops.length} {t('trips.detail.stopUnit')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canRemoveRequirement && stops.some((stop) => stop.deliveryRequirementId != null) ? (
                  <RemoveAllRequirementsButton tripId={tripId} />
                ) : null}
                {canAssign ? (
                  <Button
                    type="button"
                    variant={stops.length > 0 ? 'secondary' : 'primary'}
                    onClick={() => setAssigning(true)}
                  >
                    <Plus className="size-4" />
                    {t('trips.assign.title')}
                  </Button>
                ) : null}
              </div>
            </div>

            {stops.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center">
                <p className="font-medium">
                  {t('trips.detail.noStops')}
                </p>
                <p className="mt-2 text-sm text-text-2">
                  {t('trips.detail.noStopsHint')}
                </p>
              </div>
            ) : (
              <ol className="space-y-3">
                {stops.map((stop) => (
                  <BackendTripStopItem
                    key={stop.id}
                    stop={stop}
                    action={canRemoveRequirement && stop.deliveryRequirementId != null ? (
                      <RemoveRequirementButton tripId={tripId} requirementId={String(stop.deliveryRequirementId)} />
                    ) : null}
                  />
                ))}
              </ol>
            )}
          </section>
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

