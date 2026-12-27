import { useEffect } from 'react'
import { Button } from '@/components/ui/Button'
import { Banner } from '@/components/Banner'
import { useCurrentUser } from '@/features/auth/AuthProvider'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { getBackendJobStatusKey, runFailureKey } from './backend-job-status'
import { OptimizationRejection, OrientationJobBanner } from './OptimizationRejection'
import type { OptimizationActionScope } from './initial-optimization-action'
import { runSummary } from './run-summary'
import { useBackendOptimizationAction, type RunSnapshot } from './useBackendOptimizationAction'
import { solverConstraintMessage } from './solver-constraints'
import { NoSolutionReasons } from './NoSolutionReasons'

type Props = {
  tripId: string
  disabledReason?: string | null
  /** Phần tử nói lý do nút chạy bị mờ (`aria-describedby`). */
  describedBy?: string
  keepPinsFromPlanId?: string
  /** Màn có dải tóm tắt (`RunBackgroundBar`) và thẻ phương án ngay dưới: thẻ này không in lại trạng thái mà dải đã nói, không liệt kê phương án. */
  summarized?: boolean
  /** Lần chạy của hành động hiện tại đổi: trạng thái, phương án, kết nối. */
  onRunChange?: (run: RunSnapshot) => void
}

/** Shared by the trip setup and scoped independently across user/company/trip switches. */
export function BackendInitialActionPanel(props: Props) {
  const user = useCurrentUser()
  const t = useT()
  if (!user.companyId) return <p role="alert">{t('optimization.backend.action.accountRequired')}</p>
  const scope = { userId: user.id, companyId: user.companyId, tripId: props.tripId }
  return <ActionPanel key={JSON.stringify(scope)} {...props} scope={scope} />
}

function ActionPanel({ scope, disabledReason, describedBy, keepPinsFromPlanId, summarized = false, onRunChange }: Props & { scope: OptimizationActionScope }) {
  const t = useT()
  const { initial, jobId, job, plans, terminal, resolved, mayStart, constraintCodes, run } = useBackendOptimizationAction(scope, Boolean(disabledReason))
  const connection = run?.connection ?? null
  const told = summarized && runSummary(run) !== null
  // Hướng đặt không đọc được có dải riêng kèm nút mở Kho kiện
  const orientation = job.data?.failureCode === 'PACKING_PROFILE_ORIENTATION_INVALID'
  const failure = orientation ? null : runFailureKey(job.data?.failureCode)

  useEffect(() => {
    if (run !== null) onRunChange?.(run)
  }, [run, onRunChange])

  return <section className="flex flex-col gap-3" aria-label={t('optimization.title')}>
    <div className="flex flex-wrap gap-3">
      <Button disabled={!mayStart} loading={initial.isPending} aria-describedby={disabledReason ? describedBy : undefined}
        onClick={() => initial.handleStartNew(resolved, { keepPinsFromPlanId })}>
        {t('optimization.backend.runNew')}
      </Button>
      {initial.action && !jobId && initial.notice !== 'storage' ? (
        <Button variant="secondary" disabled={initial.isPending} onClick={initial.handleRetry}>
          {t('optimization.backend.action.retry')}
        </Button>
      ) : null}
      {/* Job đã kết thúc: đọc lại chỉ trả về cùng trạng thái cuối, nên không còn nút */}
      {jobId && !terminal ? <Button variant="secondary" onClick={() => void job.refetch()}>
        {t('optimization.backend.action.checkStatus')}
      </Button> : null}
    </div>
    {initial.notice && initial.notice !== 'rejected' ? <Banner tone="warning">{t(`optimization.backend.action.${initial.notice}`)}</Banner> : null}
    {initial.rejection ? <OptimizationRejection error={initial.rejection} /> : null}
    {initial.notice === 'rejected' || orientation ? <OrientationJobBanner /> : null}
    {job.isError && connection === null ? <p role="alert">{dataErrorMessage(job.error, t)}</p> : null}
    {connection === null ? null : <p role="status">{t(connection === 'stopped' ? 'serverRun.offlineStopped' : 'serverRun.offline')}</p>}
    {jobId && !terminal && !told && !job.isError && connection === null ? <p role="status">{t('optimization.backend.running')}</p> : null}
    {job.data && !told ? <p>{t(getBackendJobStatusKey(job.data.status, job.data.failureCode))}</p> : null}
    {failure ? <p>{t(failure)}</p> : null}
    {job.data?.status === 'NO_SOLUTION' ? <NoSolutionReasons tripId={scope.tripId} /> : null}
    {constraintCodes.length > 0 ? (
      <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-body text-danger" role="alert">
        {constraintCodes.map((code) => <li key={code}>{solverConstraintMessage(code, t)}</li>)}
      </ul>
    ) : null}
    {job.data?.creditStatus === 'REFUND_PENDING' ? <p role="status">{t('optimization.backend.action.refundPending')}</p> : null}
    {job.data?.creditStatus === 'REFUNDED' ? <p role="status">{t('optimization.backend.action.refunded')}</p> : null}
    {plans.isError ? <p role="alert">{t('optimization.backend.plansFailed')}</p> : null}
    {summarized ? null : plans.data?.map(plan => <div key={plan.id}>
      <span>{plan.plan_name ?? plan.planName ?? plan.candidateLabel ?? String(plan.id)}</span>
      {typeof plan.packed_items_count === 'number' ? <span> · {plan.packed_items_count}</span> : null}
    </div>)}
  </section>
}
