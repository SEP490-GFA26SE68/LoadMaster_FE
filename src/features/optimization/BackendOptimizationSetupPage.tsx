import { useId, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useCurrentUser } from '@/features/auth/AuthProvider'
import { Banner } from '@/components/Banner'
import { PageHero } from '@/components/PageHero'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { useBackendTripDetailQuery } from '@/features/trips/useTripsQuery'
import { useBackendTripIdQuery } from '@/features/trips/useBackendTripQuery'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { BackendLoadPlansCard } from './BackendLoadPlansCard'
import { BackendPinsCard } from './BackendPinsCard'
import { BackendSetupRun } from './BackendSetupRun'
import { useTripLoadPlansQuery } from './useLoadPlansQuery'
import { CapacityCard } from './CapacityCard'
import { useCapacityCheckQuery } from './useCapacityCheckQuery'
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

/**
 * Thiết lập tối ưu khi nhóm `trips` nối backend: một nút chính "Chạy tối ưu" gửi một lần chạy (`POST /api/trips/{id}/optimize-loading`,
 * credit một lần chạy, ba phương án), hộp thoại đọc lại trạng thái job tới khi xong, rồi mở màn So sánh của lần chạy đó. Bên dưới là các lần chạy
 * trước của chuyến. Không chọn mục tiêu hay thuật toán (D-77): máy chủ chọn theo gói. `tripId` là mã số của máy chủ. Mở từ "Chạy lại giữ
 * ghim" của Planner (`?giu-ghim=<mã phương án>`) thì có thẻ "Giữ kiện đã ghim": bật sẵn, lần chạy gửi `keepPinsFromPlanId` của phương án đó.
 * Thẻ "Sức chở" (`GET …/capacity-check`) so hàng với xe; hàng vượt xe chỉ là cảnh báo, nút chạy vẫn bật.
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
  const tripPath = `/chuyen/${encodeURIComponent(trip.tripCode)}`

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <PageHero
        title={t('serverPlans.setup.title')}
        crumbs={[{ label: t('nav.trips'), to: '/chuyen' }, { label: trip.tripCode, to: tripPath, mono: true }]}
        description={t('serverPlans.setup.description')}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-shell py-6">
        <div className="flex flex-col gap-4">
          <BackendSetupRun
            tripId={tripId}
            detail={detail.data}
            blocked={blocked}
            describedBy={blocked ? reasonId : undefined}
            keepPinsFromPlanId={keepPins && pinnedCount > 0 ? keepFrom ?? undefined : undefined}
          />
          {blocked ? (
            <Banner tone="warning" action={<Button variant="secondary" size="sm" asChild><Link to={tripPath}>{t('serverPlans.setup.backToTrip')}</Link></Button>}>
              <span id={reasonId}>{blocked}</span>
            </Banner>
          ) : null}
          {capacity.data ? <CapacityCard check={capacity.data} /> : null}
          {keepFrom !== null && plans.data !== undefined ? <BackendPinsCard count={pinnedCount} keep={keepPins} onKeepChange={setKeepPins} /> : null}
          <BackendLoadPlansCard tripId={tripId} tripCode={trip.tripCode} showAlgorithms />
        </div>
      </div>
    </div>
  )
}
