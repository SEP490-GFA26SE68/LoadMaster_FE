import { Pin, RefreshCw } from 'lucide-react'
import { useMemo } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { PageHero } from '@/components/PageHero'
import { PlanMetricsTable, type PlanMetricsColumn } from '@/components/plan-metrics/PlanMetricsTable'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { BackendRerunAction } from '@/features/optimization/BackendRerunAction'
import { computationTime } from '@/features/optimization/computation-time'
import { packageCodeIndex, type DataWarning } from '@/features/optimization/data-warnings'
import { DataWarningsBanner } from '@/features/optimization/DataWarningsBanner'
import { NoSolutionReasons } from '@/features/optimization/NoSolutionReasons'
import type { LoadPlan, OptimizationJob } from '@/features/optimization/load-plans-backend-api'
import { runAlgorithmLabel } from '@/features/optimization/server-algorithms'
import { useJobPlansQuery, useOptimizationJobQuery, useTripLoadPlansQuery } from '@/features/optimization/useLoadPlansQuery'
import { usePreloadPlanner } from '@/features/viewer3d/usePreloadPlanner'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { BackendRunPlanCard, Metric } from './BackendRunPlanCard'
import { missingMetricsReason, placedSummary, planLabelText } from './run-plan-cards'
import { useBackendTripIdQuery } from './useBackendTripQuery'
import { useRunVehiclesQuery } from './useRunVehiclesQuery'
import { RunVehicleOffers } from './RunVehicleOffers'

/**
 * So sánh phương án khi nhóm `trips` nối backend: một tới ba phương án của một lần chạy (`?lan-chay=<mã job>`, không có thì lần chạy mới nhất
 * của chuyến), mỗi phương án một thẻ theo thứ tự trong lần chạy (`BackendRunPlanCard`: tên, ảnh cách xếp từ chỗ xếp thật, lý do khi thiếu
 * kiện), dưới các thẻ là bảng chỉ số đặt cạnh nhau (`PlanMetricsTable`, đúng số máy chủ trả). Không có nút chính: mỗi thẻ mở Planner, duyệt ở
 * đó; nút phụ "Chạy lại tối ưu" (`BackendRerunAction`) tạo lần chạy mới với hạt giống mới, và lần chạy lại mang một dòng nói vậy. Kết quả của
 * máy chủ không mang MOCK RESULT. Cảnh báo dữ liệu của lần chạy (đọc trạng thái job; đọc lỗi thì bỏ qua) nằm trên các thẻ. Xe của phương án
 * (`useRunVehiclesQuery`) đọc lỗi thì chỉ mất ảnh, màn vẫn hiện. Lần chạy "Không có lời giải" có thêm lý do có thể theo kiểm sức chở hiện tại
 * của chuyến (`NoSolutionReasonsForTrip`). Dưới thẻ lần chạy là đề nghị đổi xe (`RunVehicleOffers`): xe nhỏ hơn cũng xếp đủ, hay xe lớn hơn kế
 * tiếp khi phương án đầy nhất còn thiếu kiện.
 */
export function BackendRunComparisonPage() {
  usePreloadPlanner()
  const { tripId: tripParam = '' } = useParams()
  const [searchParams] = useSearchParams()
  const runId = searchParams.get('lan-chay')
  const t = useT()
  const resolved = useBackendTripIdQuery(tripParam, runId === null)
  const latest = useTripLoadPlansQuery(runId === null ? (resolved.data ?? '') : '')
  const jobId = runId ?? latest.data?.plans.findLast((plan) => plan.jobId !== null)?.jobId ?? ''
  const plans = useJobPlansQuery(tripParam, jobId)
  const job = useOptimizationJobQuery(jobId === '' ? null : jobId)
  const loading = (runId === null && (resolved.isPending || latest.isPending)) || (jobId !== '' && plans.isPending)
  const error = resolved.error ?? latest.error ?? plans.error
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <PageHero
        title={t('serverPlans.compare.title')}
        crumbs={[{ label: t('nav.trips'), to: '/chuyen' }, { label: tripParam, to: `/chuyen/${encodeURIComponent(tripParam)}`, mono: true }]}
        description={t('serverPlans.compare.description')}
      />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-shell py-6">
        {!loading && !error && job.data?.status === 'NO_SOLUTION' ? <NoSolutionReasonsForTrip tripParam={tripParam} /> : null}
        {loading ? <div role="status" className="grid place-items-center py-12"><Spinner /></div>
          : error ? <p role="alert" className="text-body text-danger">{dataErrorMessage(error, t)}</p>
            : (plans.data ?? []).length === 0 ? <p className="text-body text-ink-2">{t('serverPlans.compare.empty')}</p>
              : <RunPlans plans={plans.data ?? []} tripParam={tripParam} jobId={jobId} job={job.data} warnings={job.data?.dataWarnings ?? []} />}
      </div>
    </div>
  )
}

/** Lưới thẻ theo số phương án của lần chạy: một phương án không giãn hết màn. */
const CARD_GRID: Readonly<Record<number, string>> = { 1: 'lg:max-w-xl', 2: 'lg:grid-cols-2' }

/**
 * Thẻ lần chạy (thuật toán của gói, thời gian tính, số kiện xếp được) rồi các thẻ phương án và bảng chỉ số; lần chạy giữ ghim (mọi phương án cùng giữ các
 * kiện đó) có một dòng nói số kiện giữ nguyên chỗ.
 */
function RunPlans({ plans, tripParam, jobId, job, warnings }: {
  plans: readonly LoadPlan[]
  tripParam: string
  jobId: string
  job: OptimizationJob | undefined
  warnings: readonly DataWarning[]
}) {
  const vehicles = useRunVehiclesQuery(tripParam, jobId, plans)
  const t = useT()
  const codes = useMemo(() => packageCodeIndex(plans), [plans])
  const columns = useMemo(() => plans.map((plan): PlanMetricsColumn => ({
    id: plan.id,
    label: planLabelText(plan),
    name: plan.planType ? t(`runs.objectives.${plan.planType}`) : null,
    metrics: plan.metrics,
    missing: missingMetricsReason(plan),
  })), [plans, t])
  const pinned = plans[0]?.placements.filter((placement) => placement.pinned).length ?? 0
  return (
    <div className="flex flex-col gap-4">
      <BackendRerunAction tripParam={tripParam} viewedJobId={jobId} stale={plans.some((plan) => plan.stale)} />
      <DataWarningsBanner warnings={warnings} codes={codes} />
      <RunCard plans={plans} job={job} />
      <RunVehicleOffers tripParam={tripParam} plans={plans} job={job} />
      {job?.rerun ? <p data-run-rerun className="flex items-center gap-1.5 text-small text-ink-2"><RefreshCw className="size-4" strokeWidth={1.5} aria-hidden />{t('serverRun.rerun.tag')}</p> : null}
      {pinned > 0 ? <p data-run-pinned className="flex items-center gap-1.5 text-small text-ink-2"><Pin className="size-4" strokeWidth={1.5} aria-hidden />{t('trips.compare.candidates.pinned', { count: pinned })}</p> : null}
      <div className={cn('grid gap-4 lg:gap-y-3', CARD_GRID[plans.length] ?? 'lg:grid-cols-3')}>
        {plans.map((plan) => <BackendRunPlanCard key={plan.id} plan={plan} vehicle={vehicles.data?.get(plan.id)} tripParam={tripParam} codes={codes} />)}
      </div>
      <PlanMetricsTable columns={columns} />
    </div>
  )
}

/** Thẻ lần chạy: mỗi dòng chỉ khi có số — không dòng nào thì không có thẻ. */
function RunCard({ plans, job }: { plans: readonly LoadPlan[]; job: OptimizationJob | undefined }) {
  const t = useT()
  const format = useFormat()
  const runAlgorithm = plans.find((plan) => plan.runAlgorithm !== null)?.runAlgorithm ?? job?.runAlgorithm ?? null
  const computationMs = job?.computationMs ?? null
  const placed = placedSummary(plans)
  const rows = [
    runAlgorithm === null ? null : { key: 'algorithm', label: t('serverPlans.algorithms.runLabel'), value: runAlgorithmLabel(runAlgorithm, t), text: true },
    computationMs === null ? null : { key: 'computation', label: t('serverRun.compare.runComputation'), value: computationTime(computationMs, t, format), text: false },
    placed === null ? null : {
      key: 'placed',
      label: t('serverRun.compare.placed'),
      value: placed.min === placed.max
        ? t('serverRun.compare.placedValue', { placed: format.integer(placed.max), total: format.integer(placed.total) })
        : t('serverRun.compare.placedRange', { min: format.integer(placed.min), max: format.integer(placed.max), total: format.integer(placed.total) }),
      text: false,
    },
  ].filter((row) => row !== null)
  if (rows.length === 0) return null
  return (
    <Card data-run-card className="px-5 py-1">
      <dl className="grid gap-x-8 sm:grid-cols-3">
        {rows.map((row) => <div key={row.key} data-run-row={row.key}><Metric label={row.label} text={row.text} last>{row.value}</Metric></div>)}
      </dl>
    </Card>
  )
}

/** Lý do có thể của lần chạy "Không có lời giải" khi chỉ có mã trên URL (mã chuyến hay mã số): đổi sang mã số của máy chủ trước. */
function NoSolutionReasonsForTrip({ tripParam }: { tripParam: string }) {
  const resolved = useBackendTripIdQuery(tripParam)
  return resolved.data === undefined ? null : <NoSolutionReasons tripId={resolved.data} />
}
