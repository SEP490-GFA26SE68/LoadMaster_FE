import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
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
import { BackendRunDialog } from './BackendRunDialog'
import { runCreditCost } from './run-inputs'
import { useBestLayout } from './useBestLayoutQuery'
import { useOptimizationCreditQuery } from './useOptimizationSetup'
import { useRunCompletion } from './useRunCompletion'
import { useRunInputs } from './useRunInputs'
import { useTripLoadPlansQuery } from './useLoadPlansQuery'
import { BackendInitialActionPanel } from './BackendInitialActionPanel'
import { CapacityCard } from './CapacityCard'
import { useCapacityCheckQuery } from './useCapacityCheckQuery'
import { RunBackgroundBar } from './RunBackgroundBar'
import type { RunSnapshot } from './useBackendOptimizationAction'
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
  const client = useQueryClient()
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
  const [run, setRun] = useState<RunSnapshot | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const openedFor = useRef<string | null>(null)
  const handleRunChange = useCallback((next: RunSnapshot) => {
    setRun(next)
    // Lần chạy có sẵn từ trước khi mở màn: chờ lần đọc đầu; còn chạy thì mở hộp, đã xong thì chỉ có dòng "Lần chạy gần nhất đã xong"
    if (openedFor.current === next.jobId || (next.restored && next.job === null)) return
    openedFor.current = next.jobId
    if (!(next.restored && next.job?.finished)) setDialogOpen(true)
  }, [])
  const jobId = run?.jobId ?? null
  const job = run?.job ?? null
  const hasPlans = (run?.plans?.length ?? 0) > 0
  const tripCode = detail.data?.trip.tripCode ?? tripId
  const finished = job?.finished === true
  const watching = jobId !== null && dialogOpen
  const credit = useOptimizationCreditQuery(watching)
  const { inputs, vehicle } = useRunInputs(detail.data, runCreditCost(credit.data), watching)
  const finale = useRunCompletion({ run, open: dialogOpen, tripCode, vehicle })
  const layout = useBestLayout(jobId, job?.progress?.layoutSeq ?? null, watching && !finished)

  // Job xong: phương án mới nằm dưới khoá của chuyến, credit đã trừ hay đã hoàn
  useEffect(() => {
    if (!finished || jobId === null) return
    void client.invalidateQueries({ queryKey: ['trips', tripId] })
    void client.invalidateQueries({ queryKey: ['billing'] })
  }, [finished, jobId, tripId, client])

  if (detail.isPending) return <div className="grid flex-1 place-items-center"><Spinner /></div>
  if (detail.isError) return <SetupError tripParam={tripParam} error={detail.error} />

  const { trip, stops } = detail.data
  const editable = trip.status === 'DRAFT' || trip.status === 'PLANNED'
  const blocked = !editable ? t('serverPlans.setup.locked') : stops.length === 0 ? t('serverPlans.setup.noStops') : null
  const tripPath = `/chuyen/${encodeURIComponent(trip.tripCode)}`
  const compareTo = (id: string) => `${tripPath}/so-sanh?lan-chay=${encodeURIComponent(id)}`

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <PageHero
        title={t('serverPlans.setup.title')}
        crumbs={[{ label: t('nav.trips'), to: '/chuyen' }, { label: trip.tripCode, to: tripPath, mono: true }]}
        description={t('serverPlans.setup.description')}

      />
      <div className="min-h-0 flex-1 overflow-y-auto px-shell py-6">
        <div className="flex flex-col gap-4">
          <BackendInitialActionPanel tripId={tripId} disabledReason={blocked} describedBy={blocked ? reasonId : undefined} keepPinsFromPlanId={keepPins && pinnedCount > 0 ? keepFrom ?? undefined : undefined} onRunChange={handleRunChange} />
          {run !== null && !dialogOpen ? <RunBackgroundBar run={run} compareTo={compareTo(run.jobId)} onOpen={() => setDialogOpen(true)} /> : null}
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
      {run !== null ? (
        <BackendRunDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          jobId={run.jobId}
          job={run.job}
          error={run.error}
          connection={run.connection}
          onCheck={run.recheck}
          hasPlans={hasPlans}
          settling={run.settling}
          finale={finale}
          constraintCodes={run.constraintCodes}
          tripId={tripId}
          inputs={inputs}
          layout={layout}
          compareTo={compareTo(run.jobId)}
        />
      ) : null}
    </div>
  )
}
