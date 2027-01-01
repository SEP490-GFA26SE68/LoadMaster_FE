import { ChevronDown, Columns2 } from 'lucide-react'
import { Link } from 'react-router'
import { FoldMotion } from '@/components/FoldMotion'
import { HistoryToggle } from '@/components/HistoryToggle'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { useRecentHistory } from '@/components/useRecentHistory'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { runsOf, type LoadPlanRun } from './load-plan-runs'
import { RunOutcomeTag } from './RunOutcomeTag'
import { planAlgorithmLabel, runAlgorithmLabel } from './server-algorithms'
import { useOptimizationJobQuery, useTripLoadPlansQuery } from './useLoadPlansQuery'

/**
 * Lịch sử của Thiết lập tối ưu bản máy chủ: mỗi lần chạy một dòng — thời điểm, các phương án A · B · C (mở Planner), "So sánh" — và nhiều
 * nhất một nhãn (lỗi thời, đã duyệt, không thì số kiện chưa xếp). Ba lần mới nhất cùng lần có bản đã duyệt, còn lại sau "Xem thêm n lần". Thuật
 * toán đã chạy của các lần đang hiện nằm trong phần gập cuối thẻ. Chuyến chưa chạy lần nào thì không có thẻ.
 */
export function BackendRunHistoryCard({ tripId, tripCode }: { tripId: string; tripCode: string }) {
  const t = useT()
  const query = useTripLoadPlansQuery(tripId)
  const runs = runsOf(query.data?.plans ?? [])
  const history = useRecentHistory(runs, (run) => run.plans.some((plan) => plan.approved))
  if (query.isSuccess && runs.length === 0) return null
  return (
    <Card>
      <CardHeader><CardTitle as="h2">{t('serverPlans.setup.history.title')}</CardTitle></CardHeader>
      <div className="flex flex-col px-4.5 pt-1.5 pb-3.5">
        {query.isPending ? <Spinner /> : null}
        {query.isError ? <p role="alert" className="py-2 text-small text-danger">{dataErrorMessage(query.error, t)}</p> : null}
        <FoldMotion open={history.expanded}>
          <ul data-run-history className="m-0 list-none divide-y divide-line-soft p-0">
            {history.shown.map((run) => <RunRow key={runKey(run)} run={run} tripCode={tripCode} />)}
          </ul>
        </FoldMotion>
        <HistoryToggle hiddenCount={history.hiddenCount} expanded={history.expanded} onToggle={history.toggle} />
        <RunAlgorithms runs={history.shown} />
      </div>
    </Card>
  )
}

const runKey = (run: LoadPlanRun) => run.jobId ?? run.plans[0]!.id

function RunRow({ run, tripCode }: { run: LoadPlanRun; tripCode: string }) {
  const t = useT()
  const at = useRunTime(run)
  const base = `/chuyen/${encodeURIComponent(tripCode)}`
  const approved = run.plans.some((plan) => plan.approved)
  const unplaced = Math.min(...run.plans.map((plan) => plan.unplaced.length))
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
      <span className="min-w-36 text-body font-medium tabular-nums text-ink-1">{at}</span>
      <span className="flex flex-wrap items-center gap-1.5">
        {run.plans.map((plan, index) => (
          <Button key={plan.id} variant="secondary" size="sm" className="min-w-9 px-2.5 pointer-coarse:h-14 pointer-coarse:min-w-14" asChild>
            <Link to={`${base}/phuong-an?revision=${encodeURIComponent(plan.id)}`} aria-label={plan.manuallyEdited && !plan.label ? t('serverPlans.setup.history.openEdited') : t('serverPlans.setup.history.open', { label: plan.label ?? index + 1 })}>
              {plan.label ?? (plan.manuallyEdited ? t('serverPlans.setup.history.edited') : index + 1)}
            </Link>
          </Button>
        ))}
      </span>
      <RunOutcomeTag stale={run.plans.some((plan) => plan.stale)} approved={approved ? t('serverPlans.plans.approved') : null} unplaced={unplaced} />
      {run.jobId && run.plans.length > 1 ? (
        <Button variant="ghost" size="sm" className="ml-auto pointer-coarse:h-14" asChild>
          <Link to={`${base}/so-sanh?lan-chay=${encodeURIComponent(run.jobId)}`}>
            <Columns2 className="size-4" aria-hidden />{t('serverPlans.plans.compare')}
          </Link>
        </Button>
      ) : null}
    </li>
  )
}

/** "08:15 · 25/12/2026"; máy chủ cũ không ghi giờ ở phương án thì đọc job, không có nữa thì số thứ tự của lần chạy. */
function useRunTime(run: LoadPlanRun): string {
  const t = useT()
  const format = useFormat()
  const planned = run.plans.find((plan) => !plan.manuallyEdited)?.createdAt
  const job = useOptimizationJobQuery(planned ? null : run.jobId)
  const createdAt = planned ?? job.data?.createdAt ?? null
  return createdAt === null ? t('serverPlans.plans.run', { at: String(run.number) }) : `${format.time(createdAt)} · ${format.date(createdAt)}`
}

/** Từ vựng thuật toán chỉ dành cho người muốn xem: hạng của gói một lần mỗi lần chạy, tên thuật toán của các phương án gộp khi trùng. */
function RunAlgorithms({ runs }: { runs: readonly LoadPlanRun[] }) {
  const t = useT()
  if (!runs.some((run) => run.plans.some((plan) => plan.algorithmName || plan.runAlgorithm))) return null
  return (
    <details className="group mt-1.5 border-t border-line-soft px-3 pt-3">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-sm text-small text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:min-h-14 [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden className="size-4 transition-transform duration-(--dur-fast) group-open:rotate-180" strokeWidth={1.75} />
        {t('serverPlans.setup.history.algorithms')}
      </summary>
      <ul className="m-0 mt-2 flex list-none flex-col gap-2.5 p-0 text-small text-ink-2">
        {runs.map((run) => <RunAlgorithm key={runKey(run)} run={run} />)}
      </ul>
    </details>
  )
}

function RunAlgorithm({ run }: { run: LoadPlanRun }) {
  const t = useT()
  const at = useRunTime(run)
  const tier = run.plans.find((plan) => plan.runAlgorithm !== null)?.runAlgorithm ?? null
  const names = new Map<string, string[]>()
  run.plans.forEach((plan, index) => {
    if (!plan.algorithmName || (plan.manuallyEdited && !plan.label)) return
    names.set(plan.algorithmName, [...(names.get(plan.algorithmName) ?? []), plan.label ?? String(index + 1)])
  })
  return (
    <li className="flex flex-col gap-0.5">
      <span className="tabular-nums text-ink-3">{at}</span>
      {tier === null ? null : <span data-run-algorithm>{t('serverPlans.plans.runAlgorithm', { name: runAlgorithmLabel(tier, t) })}</span>}
      {[...names].map(([code, plans]) => (
        <span key={code} data-plan-algorithm>{t('serverPlans.setup.history.algorithm', { plans: plans.join(', '), name: planAlgorithmLabel(code, t) })}</span>
      ))}
    </li>
  )
}
