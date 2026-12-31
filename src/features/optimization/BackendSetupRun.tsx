import { useQueryClient } from '@tanstack/react-query'
import { startTransition, useCallback, useEffect, useRef, useState } from 'react'
import type { BackendTripDetail } from '@/features/trips/trips-api'
import { BackendInitialActionPanel } from './BackendInitialActionPanel'
import { PreloadNextScreens } from './PreloadNextScreens'
import { backendRunDialogChunk } from './run-dialog-chunk'
import { runCreditCost } from './run-inputs'
import { RunBackgroundBar } from './RunBackgroundBar'
import type { DataWarning } from './data-warnings'
import type { RunSnapshot } from './useBackendOptimizationAction'
import { useBestLayout } from './useBestLayoutQuery'
import { useOptimizationCreditQuery } from './useOptimizationSetup'
import { useRunCompletion } from './useRunCompletion'
import { useRunDialog } from './useRunDialog'
import { useRunInputs } from './useRunInputs'
import { useRunLight } from './useRunLight'

/**
 * Lần chạy của Thiết lập tối ưu: nút chạy, dải "Đang chạy" và hộp chạy. Trạng thái của lần chạy nằm ở đây chứ không ở màn, nên mỗi lần đọc
 * máy chủ (một, hai giây một lần) chỉ vẽ lại phần này — dải tiêu đề và các thẻ đứng sau hộp không vẽ lại. Gói của hộp chưa về thì dải
 * "Đang chạy" nói thay.
 */
export function BackendSetupRun({ tripId, detail, blocked, describedBy, dataWarnings, keepPinsFromPlanId }: {
  tripId: string
  detail: BackendTripDetail
  /** Lý do chưa chạy được (nút tắt); `null` là chạy được. */
  blocked: string | null
  describedBy: string | undefined
  /** Cảnh báo dữ liệu màn đang hiện cạnh nút: hộp chạy không nhắc lại. */
  dataWarnings: readonly DataWarning[]
  keepPinsFromPlanId: string | undefined
}) {
  const client = useQueryClient()
  const { tripCode } = detail.trip
  const [run, setRun] = useState<RunSnapshot | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const { Dialog, reload } = useRunDialog(backendRunDialogChunk, { wanted: run !== null, preload: true })
  const open = dialogOpen && Dialog !== null
  const openedFor = useRef<string | null>(null)
  const controls = useRef<HTMLDivElement>(null)
  const light = useRunLight()
  const handleRunChange = useCallback((next: RunSnapshot) => {
    // Đọc lại lần chạy đang theo dõi: vẽ ở lượt nền, chia thành nhiều lát, để hình đang chuyển động không đứng chờ cả hộp vẽ xong
    if (openedFor.current === next.jobId) return startTransition(() => setRun(next))
    setRun(next)
    // Lần chạy có sẵn từ trước khi mở màn: chờ lần đọc đầu; còn chạy thì mở hộp, đã xong thì chỉ có dòng "Lần chạy gần nhất đã xong"
    if (next.restored && next.job === null) return
    openedFor.current = next.jobId
    if (!(next.restored && next.job?.finished)) setDialogOpen(true)
  }, [])
  const jobId = run?.jobId ?? null
  const job = run?.job ?? null
  const finished = job?.finished === true
  const watching = jobId !== null && dialogOpen
  const credit = useOptimizationCreditQuery()
  const { inputs, vehicle } = useRunInputs(detail, runCreditCost(credit.data), watching)
  const finale = useRunCompletion({ run, open, tripCode, vehicle })
  const layout = useBestLayout(jobId, job?.progress?.layoutSeq ?? null, watching && !finished)

  // Job xong: phương án mới nằm dưới khoá của chuyến, credit đã trừ hay đã hoàn
  useEffect(() => {
    if (!finished || jobId === null) return
    void client.invalidateQueries({ queryKey: ['trips', tripId] })
    void client.invalidateQueries({ queryKey: ['billing'] })
  }, [finished, jobId, tripId, client])

  const compareTo = run === null ? '' : `/chuyen/${encodeURIComponent(tripCode)}/so-sanh?lan-chay=${encodeURIComponent(run.jobId)}`
  return (
    <div ref={controls} className="contents">
      {dialogOpen || Dialog === null ? null : <PreloadNextScreens />}
      <BackendInitialActionPanel tripId={tripId} disabledReason={blocked} describedBy={describedBy} keepPinsFromPlanId={keepPinsFromPlanId} credit={credit.data} summarized onRunChange={handleRunChange} />
      {run !== null && !open ? <RunBackgroundBar run={run} compareTo={compareTo} onOpen={() => { setDialogOpen(true); reload() }} /> : null}
      {run !== null && Dialog !== null ? (
        <Dialog
          open={open}
          onOpenChange={setDialogOpen}
          jobId={run.jobId}
          job={run.job}
          shownWarnings={dataWarnings}
          error={run.error}
          connection={run.connection}
          onCheck={run.recheck}
          hasPlans={(run.plans?.length ?? 0) > 0}
          settling={run.settling}
          finale={finale}
          constraintCodes={run.constraintCodes}
          refund={run.refund}
          tripId={tripId}
          inputs={inputs}
          layout={layout}
          compareTo={compareTo}
          controls={controls}
          light={light}
        />
      ) : null}
    </div>
  )
}
