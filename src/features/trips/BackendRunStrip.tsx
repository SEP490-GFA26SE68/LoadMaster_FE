import type { ReactNode } from 'react'
import { computationTime } from '@/features/optimization/computation-time'
import type { LoadPlan, OptimizationJob } from '@/features/optimization/load-plans-backend-api'
import { planAlgorithmLabel, runAlgorithmLabel } from '@/features/optimization/server-algorithms'
import { useFormat, useT } from '@/lib/i18n'
import { usePlacedSentence } from './placed-sentence'
import { isIncompletePlan, placedSummary, planLabelText } from './run-plan-cards'
import { RunDetail, RunSummaryStrip } from './RunSummaryStrip'

/**
 * Dải lần chạy của So sánh bản máy chủ: câu nói xếp được bao nhiêu kiện, nút chạy lại (`action`), và chi tiết gập lại — thuật toán của gói,
 * thời gian tính, rồi thuật toán và thời gian của từng phương án. Số nào máy chủ không trả thì không có dòng.
 */
export function BackendRunStrip({ plans, job, action }: { plans: readonly LoadPlan[]; job: OptimizationJob | undefined; action: ReactNode }) {
  const t = useT()
  const format = useFormat()
  const title = usePlacedSentence(placedSummary(plans), plans.length)
  const runAlgorithm = plans.find((plan) => plan.runAlgorithm !== null)?.runAlgorithm ?? job?.runAlgorithm ?? null
  const computationMs = job?.computationMs ?? null
  const pinned = plans[0]?.placements.filter((placement) => placement.pinned).length ?? 0
  const measured = plans.filter((plan) => plan.algorithmName !== null || plan.computationMs !== null)
  const hasDetails = runAlgorithm !== null || computationMs !== null || pinned > 0 || job?.rerun === true || measured.length > 0
  return (
    <RunSummaryStrip
      data-run-card=""
      title={title}
      note={plans.some(isIncompletePlan) ? <p className="text-body text-ink-2">{t('planMetrics.unfit.notApprovable')}</p> : null}
      action={action}
      details={hasDetails ? (
        <dl className="m-0 flex flex-col gap-2">
          {runAlgorithm === null ? null : <RunDetail name="algorithm" label={t('serverPlans.algorithms.runLabel')}>{runAlgorithmLabel(runAlgorithm, t)}</RunDetail>}
          {computationMs === null ? null : <RunDetail name="computation" label={t('serverRun.compare.runComputation')}><span>{computationTime(computationMs, t, format)}</span></RunDetail>}
          {measured.map((plan) => (
            <RunDetail key={plan.id} name={`plan-${planLabelText(plan)}`} label={t('serverPlans.plans.candidate', { label: planLabelText(plan) })}>
              {plan.algorithmName === null ? null : <span>{planAlgorithmLabel(plan.algorithmName, t)}</span>}
              {plan.computationMs === null ? null : <span className="text-ink-2">{computationTime(plan.computationMs, t, format)}</span>}
            </RunDetail>
          ))}
          {job?.rerun ? <div data-run-rerun className="text-small text-ink-1">{t('serverRun.rerun.tag')}</div> : null}
          {pinned > 0 ? <div data-run-pinned className="text-small text-ink-1">{t('trips.compare.candidates.pinned', { count: pinned })}</div> : null}
        </dl>
      ) : null}
    />
  )
}
