import { CircleAlert, PackageOpen } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent, DialogFooter, DialogHeader } from '@/components/ui/Dialog'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { OptimizationJob } from './load-plans-backend-api'
import { BackendRunProgress, type RunInputs } from './BackendRunProgress'
import { RunBody } from './RunBody'
import { getBackendJobStatusKey, runFailed, runFailureKey, type RunRefund } from './backend-job-status'
import { computationTime } from './computation-time'
import { unseenWarnings, type DataWarning } from './data-warnings'
import { DataWarningsBanner } from './DataWarningsBanner'
import { NoSolutionReasons } from './NoSolutionReasons'
import { RUN_HEADER, RunClock } from './RunClock'
import type { RealLayout } from './run-stage/real-layout'
import type { FinaleCard } from './run-stage/run-finale'
import { FINALE_HEIGHT } from './run-stage/run-layout'
import { RunFinale } from './run-stage/RunFinale'
import { RunStage } from './run-stage/RunStage'
import { bestSample } from './run-stage/run-best'
import { returnToRunControls } from './run-focus'
import type { RunConnection } from './run-poll'
import { runAlgorithmLabel } from './server-algorithms'
import { serverRunItems } from './server-run-items'
import { solverConstraintMessage } from './solver-constraints'
import { useRunTrace } from './useRunTrace'
import { ViewPlansLink } from './ViewPlansLink'

/**
 * Hộp thoại một lần chạy tối ưu của máy chủ. Đang chạy: `BackendRunProgress` (hình, đồng hồ so giới hạn, số sống, các bước, đầu vào của
 * lần chạy — chỉ phần máy chủ hay chuyến có số). Vùng `role="status"` là câu trạng thái của job, thêm tên bước khi máy chủ báo bước, nên
 * chỉ đổi theo bước. Xong mà có phương án: cảnh kết (`finale`) dựng từng phương án rồi màn mở So sánh. Không có cảnh kết: trạng thái, mã
 * lần chạy, thời gian tính (giây từ 1 giây trở lên), số phương án đã lưu. Không ra phương án: lý do, các mã ràng buộc cứng đã chặn
 * (`violatedConstraints`) và việc hoàn credit khi máy chủ báo. Cảnh báo dữ liệu của job (`dataWarnings`) hiện ngay khi máy chủ trả, chỉ có
 * số kiện (hộp thoại chưa có phương án để đổi mã số sang mã kiện); cảnh báo màn đứng sau đã nói (`shownWarnings`) thì không nhắc lại.
 */
export function BackendRunDialog({ open, onOpenChange, jobId, job, error, compareTo, hasPlans, constraintCodes = [], refund = null, inputs, tripId, connection = null, onCheck, settling = false, finale = [], layout = null, controls, light = false, shownWarnings = [] }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  jobId: string
  /** `null` cho tới lần đọc trạng thái đầu tiên. */
  job: OptimizationJob | null
  error: unknown
  hasPlans: boolean
  compareTo: string
  /** Mã ràng buộc cứng gom từ kiện chưa xếp của lần chạy. */
  constraintCodes?: readonly string[]
  /** Máy chủ đã hoàn hay đang hoàn credit của lần chạy; `null` là không nói gì. */
  refund?: RunRefund
  /** Đầu vào thật của lần chạy (số kiện, điểm giao, xe). */
  inputs?: RunInputs
  /** Mã số chuyến của máy chủ: lần chạy "Không có lời giải" nói lý do có thể theo kiểm sức chở hiện tại. */
  tripId?: string
  /** Mất kết nối trong lúc đọc trạng thái: giữ hình và số đã đọc, câu trạng thái nói đang thử lại hay đã dừng. */
  connection?: RunConnection
  /** Đọc lại trạng thái ngay, khi app đã thôi tự đọc. */
  onCheck?: () => void
  /** Lần chạy đã xong, phương án còn đang đọc: giữ bố cục đang chạy để hộp không co lại rồi nở ra. */
  settling?: boolean
  /** Thẻ của cảnh kết (`useRunCompletion`); rỗng là không có cảnh kết. */
  finale?: readonly FinaleCard[]
  /** Cách xếp thật máy chủ gửi trong lúc chạy (`useBestLayout`); `null` là hình vẽ khối mẫu. */
  layout?: RealLayout | null
  /** Vùng nút chạy và dải của màn: đóng hộp thì con trỏ về đó. */
  controls?: RefObject<HTMLElement | null>
  /** Máy không có card đồ hoạ (`useRunLight`): chuyển động của hộp đi từng nấc. */
  light?: boolean
  /** Cảnh báo dữ liệu màn mở hộp này đang hiện. */
  shownWarnings?: readonly DataWarning[]
}) {
  const t = useT()
  const status = job?.status ?? 'PENDING'
  const failed = runFailed(status)
  const finished = job?.finished === true && (failed || !settling)
  const celebrating = finished && !failed && !error && finale.length > 0
  const title = error ? t('serverPlans.job.loadError') : failed ? t('serverPlans.job.failedTitle') : finished ? t('serverPlans.job.finishedTitle') : t('serverPlans.job.title')
  const running = !finished && !error
  const watch = useRunTrace(jobId, job)
  const steps = serverRunItems(job, watch.sawImproving, t)
  const currentStep = status === 'RUNNING' && job?.progress?.stage ? steps.find((step) => step.state === 'current') : undefined
  const size = inputs?.vehicleSize ?? null
  // Không có lời giải thì chỗ của hình là lý do; lỗi, hết giờ, bị huỷ thì hình thu còn một dải với số cuối cùng đọc được
  const last = failed && status !== 'NO_SOLUTION' ? bestSample(job?.progress) : null
  const failure = failed ? runFailureKey(job?.failureCode) : null
  const outcome = t(getBackendJobStatusKey(status, job?.failureCode))
  const statusText = error ? dataErrorMessage(error, t) : celebrating ? t('serverRun.done', { count: finale.length }) : failure ? `${outcome}. ${t(failure)}` : outcome
  const offline = connection === null ? null : t(connection === 'stopped' ? 'serverRun.offlineStopped' : 'serverRun.offline')
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sheet data-run-light={light || undefined} className={cn('md:max-h-[calc(100dvh-3rem)] md:overflow-visible', running || celebrating ? 'w-240' : 'w-160')} onCloseAutoFocus={(event) => returnToRunControls(event, controls?.current ?? null)}>
        <DialogHeader icon={failed || error ? CircleAlert : PackageOpen} tone={failed || error ? 'danger' : 'info'} title={title} className={RUN_HEADER}>
          {running ? <RunClock running={status === 'RUNNING'} serverElapsedMs={job?.elapsedMs ?? null} limitSec={job?.timeLimitSec ?? null} /> : null}
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-4 px-5 py-4 max-md:flex-none md:overflow-y-auto md:px-7">
          <p role={failed || error ? 'alert' : 'status'} className={failed || error ? 'text-body text-danger' : 'text-body text-ink-1'}>
            {offline ?? (currentStep ? `${statusText} — ${currentStep.label}` : statusText)}
          </p>
          {failed && refund !== null ? (
            <p className="text-body text-ink-1">{t(refund === 'done' ? 'serverRun.refunded' : 'optimization.backend.action.refundPending')}</p>
          ) : null}
          {connection === 'stopped' && onCheck ? (
            <Button type="button" variant="secondary" className="self-start" onClick={onCheck}>{t('optimization.backend.action.checkStatus')}</Button>
          ) : null}
          {running ? <RunBody key={jobId} className="h-106 lg:[@media(max-height:719px)]:h-69"><BackendRunProgress job={job} steps={steps} watch={watch} size={size} layout={layout} inputs={inputs} /></RunBody> : null}
          {celebrating ? <RunBody key="finale" className={FINALE_HEIGHT}><RunFinale cards={finale} /></RunBody> : null}
          {last === null || last.placed === null ? null : (
            <RunStage strip size={size} placed={last.placed} total={job?.progress?.totalPackages ?? null} volumePercent={last.volumePercent} usedLengthCm={last.usedLengthCm} evaluations={null} />
          )}
          {status === 'NO_SOLUTION' && tripId ? <NoSolutionReasons tripId={tripId} /> : null}
          <DataWarningsBanner warnings={unseenWarnings(job?.dataWarnings ?? [], shownWarnings)} />
          {constraintCodes.length > 0 ? (
            <div className="flex flex-col gap-2">
              <p className="text-small font-medium text-ink-2">{t('serverPlans.job.constraintsHeading')}</p>
              <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-body text-danger">
                {constraintCodes.map((code) => (
                  <li key={code}>{solverConstraintMessage(code, t)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {job?.pinnedCount != null && job.pinnedCount > 0 ? (
            <p className="text-small text-ink-2">{t('serverPlans.job.pinned', { count: job.pinnedCount })}</p>
          ) : null}
          {finished && !celebrating && job?.packedPlanCount != null && job.packedPlanCount > 0 ? (
            <p className="text-small text-ink-2">{t('serverPlans.job.plans', { count: job.packedPlanCount })}</p>
          ) : null}
        </div>
        <DialogFooter className="max-md:sticky max-md:bottom-0 max-md:z-1 max-md:flex-wrap max-md:px-5 md:rounded-b-xl">
          <RunNote jobId={jobId} job={job} />
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            {finished || error ? t('serverPlans.job.close') : t('serverPlans.job.keepWaiting')}
          </Button>
          {celebrating ? <ViewPlansLink to={compareTo} /> : finished && !failed && hasPlans ? <Button asChild><Link to={compareTo}>{t('serverPlans.job.compare')}</Link></Button> : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Ghi chú chân hộp: hạng thuật toán của gói, thời gian tính khi đã xong, và mã lần chạy. Từ 768 px chữ xuống dòng cạnh nút, không đẩy nút xuống hàng riêng. */
function RunNote({ jobId, job }: { jobId: string; job: OptimizationJob | null }) {
  const t = useT()
  const format = useFormat()
  return (
    <dl className="m-0 mr-auto flex min-w-0 flex-wrap gap-x-4 gap-y-0.5 text-small text-ink-2 md:flex-1">
      {job?.runAlgorithm == null ? null : <NoteItem label={t('serverPlans.algorithms.runLabel')}><span data-run-algorithm>{runAlgorithmLabel(job.runAlgorithm, t)}</span></NoteItem>}
      {job?.computationMs == null ? null : (
        <NoteItem label={t('serverPlans.job.computation')}><span data-run-computation className="font-mono tabular-nums">{computationTime(job.computationMs, t, format)}</span></NoteItem>
      )}
      <NoteItem label={t('serverPlans.job.code')}><span className="font-mono break-all">{jobId}</span></NoteItem>
    </dl>
  )
}

function NoteItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-baseline gap-1.5">
      <dt className="text-ink-3">{label}</dt>
      <dd className="m-0 min-w-0">{children}</dd>
    </div>
  )
}
