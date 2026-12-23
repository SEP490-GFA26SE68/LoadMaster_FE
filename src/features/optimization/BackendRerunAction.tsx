import { useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Banner } from '@/components/Banner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import { useBackendTripIdQuery } from '@/features/trips/useBackendTripQuery'
import type { BackendTripDetail } from '@/features/trips/trips-api'
import { useBackendTripDetailQuery } from '@/features/trips/useTripsQuery'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import type { CreditBlock } from '@/lib/mock-db'
import { BackendRunDialog } from './BackendRunDialog'
import { OptimizationRejection, OrientationJobBanner } from './OptimizationRejection'
import type { OptimizationActionScope } from './initial-optimization-action'
import { useBackendOptimizationAction } from './useBackendOptimizationAction'
import { useOptimizationCreditQuery } from './useOptimizationSetup'
import { useBestLayout } from './useBestLayoutQuery'
import { useRunCompletion } from './useRunCompletion'
import { useRunInputs } from './useRunInputs'

/**
 * Nút phụ "Chạy lại tối ưu · n credit" của màn So sánh theo lần chạy bản máy chủ: một lần chạy mới với hạt giống ngẫu nhiên mới
 * (`POST …/optimize-loading` thân `{ rerun: true }`), giá chạy lại của bảng giá máy chủ. Không có nút khi: người xem thiếu `optimization.run`,
 * chuyến không còn Đã lập kế hoạch, phương án của lần chạy đang xem đã lỗi thời, hay máy chủ chưa có việc chạy lại (bảng giá không trả
 * `rerunOptimizationCost` — D-20). Hết credit hay chưa có gói: nút mờ kèm lý do ngay cạnh. Khoá một lần lưu `sessionStorage` trước lời gọi,
 * dùng chung hành động của chuyến với Thiết lập tối ưu (`useBackendOptimizationAction`): bấm đúp, tải lại trang không tính credit hai lần,
 * và đang có lần chạy chưa xong thì không tạo thêm. Chạy xong mở So sánh của lần chạy mới.
 */
export function BackendRerunAction({ tripParam, viewedJobId, stale }: { tripParam: string; viewedJobId: string; stale: boolean }) {
  const user = useAuthSafe()?.user ?? null
  const companyId = user?.companyId ?? null
  const allowed = user !== null && companyId !== null && can(user.role, 'optimization.run')
  const tripId = useBackendTripIdQuery(tripParam, allowed)
  const detail = useBackendTripDetailQuery(allowed ? (tripId.data ?? '') : '')
  const credit = useOptimizationCreditQuery(allowed)
  const rerun = credit.data?.rerun ?? null
  if (!allowed || stale || rerun === null || tripId.data === undefined || detail.data?.trip.status !== 'PLANNED') return null
  const scope = { userId: user.id, companyId, tripId: tripId.data }
  return (
    <RerunControl
      // Sang lần chạy mới là một nút mới: hộp chạy của lần trước không còn trên màn
      key={JSON.stringify([scope, viewedJobId])}
      scope={scope}
      tripCode={detail.data.trip.tripCode}
      viewedJobId={viewedJobId}
      cost={rerun.cost}
      block={rerun.block}
      balance={credit.data?.balance ?? 0}
      unlimited={credit.data?.unlimited === true}
      detail={detail.data}
    />
  )
}

function RerunControl({ scope, tripCode, viewedJobId, cost, block, balance, unlimited, detail }: {
  scope: OptimizationActionScope
  tripCode: string
  viewedJobId: string
  cost: number
  block: CreditBlock | null
  balance: number
  unlimited: boolean
  detail: BackendTripDetail
}) {
  const t = useT()
  const format = useFormat()
  const client = useQueryClient()
  const reasonId = useId()
  const { initial, jobId, job, plans, terminal, resolved, mayStart, run } = useBackendOptimizationAction(scope, block !== null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [dialogJob, setDialogJob] = useState<string | null>(null)
  const requested = useRef(false)
  const opened = useRef<string | null>(null)
  const settled = useRef<string | null>(null)
  const finished = job.data?.finished === true
  const hasPlans = (plans.data?.length ?? 0) > 0
  const { inputs, vehicle } = useRunInputs(detail, unlimited ? null : cost, dialogJob !== null)
  const finale = useRunCompletion({ run, open: run !== null && dialogJob === run.jobId, tripCode, vehicle })
  const layout = useBestLayout(run?.jobId ?? null, run?.job?.progress?.layoutSeq ?? null, dialogJob !== null && !finished)

  // Hộp chạy mở cho lần chạy vừa bấm, hay cho lần chạy lại còn đang chạy khi màn mở lại (tải lại trang giữa chừng) — không cho lần đang xem
  useEffect(() => {
    if (jobId === null || jobId === viewedJobId || opened.current === jobId) return
    if (!requested.current && (job.data === undefined || job.data.finished)) return
    opened.current = jobId
    setDialogJob(jobId)
  }, [jobId, viewedJobId, job.data])

  // Xong: số dư và phương án của chuyến đổi. Mở So sánh của lần chạy mới là việc của `useRunCompletion`, như Thiết lập tối ưu
  useEffect(() => {
    if (!finished || jobId === null || opened.current !== jobId || settled.current === jobId) return
    if (!plans.isFetched && !plans.isError) return
    settled.current = jobId
    void client.invalidateQueries({ queryKey: ['trips'] })
    void client.invalidateQueries({ queryKey: ['billing'] })
  }, [finished, jobId, plans.isFetched, plans.isError, client])

  // Máy chủ từ chối dứt khoát (hết credit…): số dư trên màn có thể đã cũ
  useEffect(() => {
    if (initial.rejection) void client.invalidateQueries({ queryKey: ['billing'] })
  }, [initial.rejection, client])

  function handleConfirm() {
    requested.current = true
    initial.handleStartNew(resolved, { rerun: true })
    setConfirmOpen(false)
  }

  // Hành động của chuyến (từ màn này hay Thiết lập tối ưu) có job chưa kết thúc: chờ nó, không tạo lần chạy thứ hai
  const busy = jobId !== null && job.data !== undefined && !terminal
  const reason = block !== null ? t(`optimization.credit.blocked.${block}`) : busy ? t('serverRun.rerun.busy') : null
  const label = unlimited ? t('serverRun.rerun.buttonFree') : t('serverRun.rerun.button', { count: cost })
  return (
    <div data-rerun className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap items-center justify-end gap-3">
        {reason ? <p id={reasonId} className="text-small font-semibold text-warning">{reason}</p> : null}
        {initial.action && !jobId && initial.notice !== null && initial.notice !== 'storage' ? (
          <Button variant="secondary" disabled={initial.isPending} onClick={initial.handleRetry}>{t('optimization.backend.action.retry')}</Button>
        ) : null}
        {jobId !== null && job.isError && !terminal ? (
          <Button variant="secondary" onClick={() => void job.refetch()}>{t('optimization.backend.action.checkStatus')}</Button>
        ) : null}
        <Button
          variant="secondary"
          disabled={!mayStart}
          loading={initial.isPending}
          aria-describedby={reason ? reasonId : undefined}
          onClick={() => setConfirmOpen(true)}
        >
          {initial.isPending ? null : <RefreshCw className="size-4" strokeWidth={1.5} aria-hidden />}
          {label}
        </Button>
      </div>
      {initial.notice && initial.notice !== 'rejected' ? <Banner tone="warning">{t(`optimization.backend.action.${initial.notice}`)}</Banner> : null}
      {initial.notice === 'rejected' ? <OrientationJobBanner /> : null}
      {initial.rejection ? <OptimizationRejection error={initial.rejection} /> : null}
      {jobId !== null && job.isError && run?.connection === null && dialogJob !== jobId ? <p role="alert" className="text-body text-danger">{dataErrorMessage(job.error, t)}</p> : null}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('serverRun.rerun.confirmTitle')}
        description={t('serverRun.rerun.confirmBody')}
        cancelLabel={t('serverRun.rerun.cancel')}
        confirmLabel={t('serverRun.rerun.confirm')}
        onConfirm={handleConfirm}
      >
        <div className="flex flex-col gap-2 px-7 pb-5 text-body text-ink-2">
          <p data-rerun-cost className="font-semibold text-ink-strong tabular-nums">
            {unlimited ? t('optimization.credit.usageUnlimited') : t('serverRun.rerun.cost', { count: cost, left: format.integer(balance) })}
          </p>
          <p>{t('serverRun.rerun.confirmSame')}</p>
        </div>
      </ConfirmDialog>
      {run !== null && dialogJob === run.jobId ? (
        <BackendRunDialog
          open
          onOpenChange={(open) => { if (!open) setDialogJob(null) }}
          jobId={run.jobId}
          job={run.job}
          error={run.error}
          connection={run.connection}
          onCheck={run.recheck}
          hasPlans={hasPlans}
          settling={run.settling}
          finale={finale}
          constraintCodes={run.constraintCodes}
          refund={run.refund}
          tripId={scope.tripId}
          inputs={inputs}
          layout={layout}
          compareTo={`/chuyen/${encodeURIComponent(tripCode)}/so-sanh?lan-chay=${encodeURIComponent(run.jobId)}`}
        />
      ) : null}
    </div>
  )
}
