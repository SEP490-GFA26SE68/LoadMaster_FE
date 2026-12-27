import { useMemo } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { PageHero } from '@/components/PageHero'
import { PlanMetricsTable, type PlanMetricsColumn } from '@/components/plan-metrics/PlanMetricsTable'
import { Spinner } from '@/components/ui/Spinner'
import { BackendRerunAction } from '@/features/optimization/BackendRerunAction'
import { packageCodeIndex, type DataWarning } from '@/features/optimization/data-warnings'
import { DataWarningsBanner } from '@/features/optimization/DataWarningsBanner'
import { NoSolutionReasons } from '@/features/optimization/NoSolutionReasons'
import type { LoadPlan, OptimizationJob } from '@/features/optimization/load-plans-backend-api'
import { useJobPlansQuery, useOptimizationJobQuery, useTripLoadPlansQuery } from '@/features/optimization/useLoadPlansQuery'
import { usePreloadPlanner } from '@/features/viewer3d/usePreloadPlanner'
import { dataErrorMessage, useFormat, useT } from '@/lib/i18n'
import { comparePlanMetrics, planLeads } from '@/lib/plan-metric-rows'
import { BackendRunPlanCard } from './BackendRunPlanCard'
import { BackendRunStrip } from './BackendRunStrip'
import { missingMetricsReason, planLabelText } from './run-plan-cards'
import { RunPlanGrid } from './RunPlanCard'
import { StaleRunBanner } from './StaleRunBanner'
import { useBackendTripIdQuery } from './useBackendTripQuery'
import { useRunVehiclesQuery } from './useRunVehiclesQuery'
import { RunVehicleOffers } from './RunVehicleOffers'

/**
 * So sánh phương án khi nhóm `trips` nối backend: một tới ba phương án của một lần chạy (`?lan-chay=<mã job>`, không có thì lần chạy mới nhất
 * của chuyến), mỗi phương án một thẻ theo thứ tự trong lần chạy (`BackendRunPlanCard`: tên, ảnh cách xếp từ chỗ xếp thật, phương án hơn ở đâu
 * hoặc vì sao thiếu kiện), dưới các thẻ là bảng chỉ số đặt cạnh nhau (`PlanMetricsTable`, đúng số máy chủ trả). Không có nút chính: mỗi thẻ mở Planner, duyệt ở
 * đó; nút phụ "Chạy lại tối ưu" (`BackendRerunAction`) tạo lần chạy mới với hạt giống mới, và lần chạy lại có một dòng nói vậy ở "Chi tiết lần chạy". Kết quả của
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

/**
 * Dải lần chạy (câu trả lời và nút chạy lại), các thẻ phương án — mỗi thẻ nói phương án đó hơn ở đâu —, rồi bảng chỉ số. Phương án lỗi thời thì
 * một câu cho cả lần chạy: mọi phương án của lần chạy cùng chung một chuyến.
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
  const format = useFormat()
  const codes = useMemo(() => packageCodeIndex(plans), [plans])
  const columns = useMemo(() => plans.map((plan): PlanMetricsColumn => ({
    id: plan.id,
    label: planLabelText(plan),
    name: plan.planType ? t(`runs.objectives.${plan.planType}`) : null,
    metrics: plan.metrics,
    missing: missingMetricsReason(plan),
  })), [plans, t])
  const comparison = useMemo(() => comparePlanMetrics(columns, t, format), [columns, t, format])
  const stale = plans.some((plan) => plan.stale)
  return (
    <div className="flex flex-col gap-4">
      <DataWarningsBanner warnings={warnings} codes={codes} />
      {stale ? <StaleRunBanner tripParam={tripParam} /> : null}
      <BackendRunStrip plans={plans} job={job} action={<BackendRerunAction tripParam={tripParam} viewedJobId={jobId} stale={stale} />} />
      <RunVehicleOffers tripParam={tripParam} plans={plans} job={job} />
      <RunPlanGrid count={plans.length}>
        {plans.map((plan) => (
          <BackendRunPlanCard key={plan.id} plan={plan} vehicle={vehicles.data?.get(plan.id)} tripParam={tripParam} codes={codes} leads={planLeads(columns, comparison, plan.id)} />
        ))}
      </RunPlanGrid>
      <PlanMetricsTable columns={columns} />
    </div>
  )
}

/** Lý do có thể của lần chạy "Không có lời giải" khi chỉ có mã trên URL (mã chuyến hay mã số): đổi sang mã số của máy chủ trước. */
function NoSolutionReasonsForTrip({ tripParam }: { tripParam: string }) {
  const resolved = useBackendTripIdQuery(tripParam)
  return resolved.data === undefined ? null : <NoSolutionReasons tripId={resolved.data} />
}
