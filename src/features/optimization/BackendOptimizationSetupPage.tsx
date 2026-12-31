import { useId, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useCurrentUser } from '@/features/auth/AuthProvider'
import { Banner } from '@/components/Banner'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { TripFormSection } from '@/features/trips/TripFormSection'
import { useBackendTripDetailQuery } from '@/features/trips/useTripsQuery'
import { useBackendTripIdQuery } from '@/features/trips/useBackendTripQuery'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { BackendPinsCard } from './BackendPinsCard'
import { BackendRunHistoryCard } from './BackendRunHistoryCard'
import { BackendSetupRun } from './BackendSetupRun'
import { OptimizationMethod } from './OptimizationMethod'
import { SetupCargoSection } from './SetupCargoSection'
import { SetupCandidateList } from './SetupSettingsFields'
import { useTripLoadPlansQuery } from './useLoadPlansQuery'
import { CapacityCard, CapacityWarning } from './CapacityCard'
import { DataWarningsBanner } from './DataWarningsBanner'
import { useCapacityCheckQuery } from './useCapacityCheckQuery'
import { useOptimizationCreditQuery } from './useOptimizationSetup'
export { BackendInitialActionPanel as BackendOptimizationSetupPage } from './BackendInitialActionPanel'

/** Mã trên URL có thể là mã chuyến (liên kết từ Giám sát, nhật ký): đổi sang mã số của máy chủ trước. */
export function BackendOptimizationSetupRoute() {
  const { tripId = '' } = useParams()
  const user = useCurrentUser()
  const resolved = useBackendTripIdQuery(tripId)
  if (resolved.isError) return <SetupError tripParam={tripId} error={resolved.error} />
  if (resolved.data === undefined) return <div className="grid flex-1 place-items-center"><Spinner /></div>
  return <BackendTripOptimizationPage key={JSON.stringify([user.id, user.companyId, resolved.data])} tripId={resolved.data} />
}

/** Đọc chuyến lỗi: vẫn có dải trời với đường dẫn về chuyến (mã trên URL) để có lối về, rồi câu lỗi. */
function SetupError({ tripParam, error }: { tripParam: string; error: unknown }) {
  const t = useT()
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <PageHero
        title={t('serverPlans.setup.title')}
        crumbs={[{ label: t('nav.trips'), to: '/chuyen' }, { label: tripParam, to: `/chuyen/${encodeURIComponent(tripParam)}`, mono: true }]}
      />
      <p role="alert" className="px-shell py-8 text-body text-danger">{dataErrorMessage(error, t)}</p>
    </div>
  )
}

/** "Cách hệ thống tính" theo hạng của gói. Thành phần riêng để gói chỉ được đọc sau khi đã đọc xong chuyến, không chen trước nó. */
function SetupMethod() {
  const credit = useOptimizationCreditQuery()
  return <OptimizationMethod tier={credit.data?.algorithmTier} className="mt-3" />
}

/**
 * Thiết lập tối ưu khi nhóm `trips` nối backend. Bên trái là các phần đánh số (hàng và xe, sẽ nhận phương án nào, kiện đã ghim khi mở từ
 * "Chạy lại giữ ghim" của Planner — `?giu-ghim=<mã phương án>`, lần chạy gửi `keepPinsFromPlanId`). Bên phải là thẻ chạy: sức chở (`GET
 * …/capacity-check`; hàng vượt xe chỉ là cảnh báo), dữ liệu còn thiếu của kiện (cùng lần đọc, đứng trước nút chạy, không chặn), số dư credit và nút chính ghi giá, gửi một lần chạy (`POST /api/trips/{id}/optimize-loading`,
 * trừ credit một lần), hộp thoại đọc lại job tới khi xong rồi mở So sánh. "Cách hệ thống tính" ở phần 2 nói theo hạng thuật toán đang được dùng. Các lần chạy trước ở dưới cột trái; trên màn hẹp thẻ chạy đứng
 * trước lịch sử. Không chọn mục tiêu hay thuật toán (D-77). `tripId` là mã số của máy chủ.
 */
function BackendTripOptimizationPage({ tripId }: { tripId: string }) {
  const t = useT()
  const reasonId = useId()
  const detail = useBackendTripDetailQuery(tripId)
  const capacity = useCapacityCheckQuery(tripId)
  // Mã trên URL (mã chuyến hay mã số): đường dẫn về chuyến khi chưa đọc được mã chuyến
  const { tripId: tripParam = tripId } = useParams()
  const [params] = useSearchParams()
  const keepFrom = params.get('giu-ghim')
  const plans = useTripLoadPlansQuery(keepFrom === null ? '' : tripId)
  const [keepPins, setKeepPins] = useState(true)
  const pinSource = keepFrom === null ? undefined : plans.data?.plans.find((plan) => plan.id === keepFrom)
  const pinnedCount = pinSource?.placements.filter((placement) => placement.pinned).length ?? 0

  // Đã đọc được chuyến thì lần đọc lại lỗi không gỡ màn: hộp chạy và cảnh kết đang mở phải còn đó
  if (detail.data === undefined) {
    return detail.isError ? <SetupError tripParam={tripParam} error={detail.error} /> : <div className="grid flex-1 place-items-center"><Spinner /></div>
  }

  const { trip, stops } = detail.data
  const editable = trip.status === 'DRAFT' || trip.status === 'PLANNED'
  // Chuyến còn Nháp là chưa chốt thứ tự điểm giao: máy chủ cũng chỉ nhận chuyến Đã lập kế hoạch
  const blocked = !editable
    ? t('serverPlans.setup.locked')
    : stops.length === 0
      ? t('serverPlans.setup.noStops')
      : trip.status === 'DRAFT'
        ? t('optimization.check.routeMissing')
        : null
  const dataWarnings = capacity.data?.dataWarnings ?? []
  const tripPath = `/chuyen/${encodeURIComponent(trip.tripCode)}`

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <PageHero
        title={t('serverPlans.setup.title')}
        crumbs={[{ label: t('nav.trips'), to: '/chuyen' }, { label: trip.tripCode, to: tripPath, mono: true }]}
        description={t('serverPlans.setup.description')}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-shell py-6">
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px] xl:grid-rows-[auto_1fr]">
          <Card className="min-w-0">
            <TripFormSection number={1} title={t('serverPlans.setup.cargo.title')}><SetupCargoSection detail={detail.data} /></TripFormSection>
            <TripFormSection number={2} title={t('optimization.candidatesTitle')}>
              <SetupCandidateList />
              <SetupMethod />
            </TripFormSection>
            {keepFrom !== null && plans.data !== undefined ? <BackendPinsCard count={pinnedCount} keep={keepPins} onKeepChange={setKeepPins} /> : null}
          </Card>
          <Card className="min-w-0 divide-y divide-line-soft xl:sticky xl:top-0 xl:col-start-2 xl:row-span-2 xl:row-start-1">
            {capacity.data ? <div className="p-5"><CapacityCard check={capacity.data} /></div> : null}
            <div className="flex flex-col gap-3 p-5">
              <DataWarningsBanner warnings={dataWarnings} />
              <BackendSetupRun
                tripId={tripId}
                detail={detail.data}
                blocked={blocked}
                describedBy={blocked ? reasonId : undefined}
                dataWarnings={dataWarnings}
                keepPinsFromPlanId={keepPins && pinnedCount > 0 ? keepFrom ?? undefined : undefined}
              />
              {blocked ? (
                <Banner tone="warning">
                  <div className="flex flex-col items-start gap-2.5">
                    <span id={reasonId}>{blocked}</span>
                    <Button variant="secondary" size="sm" asChild><Link to={tripPath}>{t('serverPlans.setup.backToTrip')}</Link></Button>
                  </div>
                </Banner>
              ) : null}
              {capacity.data ? <CapacityWarning check={capacity.data} /> : null}
            </div>
          </Card>
          <div className="min-w-0"><BackendRunHistoryCard tripId={tripId} tripCode={trip.tripCode} /></div>
        </div>
      </div>
    </div>
  )
}
