import { expandPackages } from '@/domain/cargo'
import { planLabelAt, type OptimizationRequest, type OptimizationResult, type PlanLabel, type PlanObjective, type UnplacedPackage } from '@/domain/models'
import { planMetricsOf, type PlanMetrics } from '@/domain/plan-metrics'
import { bestPlanMetrics, type PlanMetricKey } from '@/lib/plan-metric-rows'
import type { CandidatePlan } from '@/services/optimization'
import type { TryInput } from './try-form'

/**
 * Số của một lần thử — đọc từ các phương án của **một** lần chạy bộ tối ưu mô phỏng (một tới ba: mục tiêu nào chọn trùng cách xếp của mục
 * tiêu trước thì lần chạy bỏ), không tính lại phương án nào. Thuần, có test.
 */

/** Kiện chưa xếp của một phương án, gộp theo loại kiện (0–3) rồi theo lý do, giữ thứ tự gặp trong kết quả. */
export type TryUnplaced = { readonly kind: number; readonly reason: UnplacedPackage['reasonCode']; readonly count: number }

/** Chỉ số được so giữa các phương án, theo thứ tự các hàng của thẻ: kiện lên xe, rồi chỉ số của từng mục tiêu. */
export const TRY_METRICS = ['packed', 'usedLength', 'stopOverlap', 'weightHeight'] as const satisfies readonly PlanMetricKey[]
export type TryMetric = (typeof TRY_METRICS)[number]

export type TryPlan = {
  readonly id: PlanLabel
  readonly objective: PlanObjective
  readonly result: OptimizationResult
  readonly placedCount: number
  /** Chỉ số tính từ chính cách xếp (`planMetricsOf`); `null` khi không kiện nào lên xe. */
  readonly metrics: PlanMetrics | null
  readonly unplaced: readonly TryUnplaced[]
}

export type TryOutcome = {
  readonly input: TryInput
  readonly request: OptimizationRequest
  readonly totalCount: number
  /** Hàng có từ hai điểm giao trở lên. Một điểm giao thì không có gì để chồng lấn — màn bỏ hàng đó và nói vì sao. */
  readonly multiStop: boolean
  readonly plans: readonly TryPlan[]
  /** Nhãn các phương án tốt nhất ở từng chỉ số; vắng khi mọi phương án bằng nhau hay có phương án không có số. */
  readonly best: Partial<Record<TryMetric, ReadonlySet<string>>>
}

function unplacedOf(request: OptimizationRequest, result: OptimizationResult): TryUnplaced[] {
  const { packageIdByInstanceId } = expandPackages(request.packages)
  const kindIds = request.packages.map(({ id }) => id)
  const groups = new Map<string, TryUnplaced>()
  for (const item of result.unplacedPackages) {
    const kind = Math.max(0, kindIds.indexOf(packageIdByInstanceId.get(item.packageInstanceId) ?? ''))
    const key = `${kind}:${item.reasonCode}`
    groups.set(key, { kind, reason: item.reasonCode, count: (groups.get(key)?.count ?? 0) + 1 })
  }
  return [...groups.values()]
}

/** Các phương án của một lần thử theo thứ tự A · B · C của lần chạy, kèm "tốt nhất" như màn So sánh (`bestPlanMetrics`). */
export function tryOutcome(input: TryInput, request: OptimizationRequest, candidates: readonly CandidatePlan[]): TryOutcome {
  const { instances } = expandPackages(request.packages)
  const multiStop = new Set(request.packages.map((line) => line.deliveryStop)).size > 1
  const plans = candidates.map(({ objective, result }, index): TryPlan => ({
    id: planLabelAt(index),
    objective,
    result,
    placedCount: result.placements.length,
    metrics: planMetricsOf({ vehicle: request.vehicle, placements: result.placements, instances }),
    unplaced: unplacedOf(request, result),
  }))
  const { stopOverlap, ...best } = bestPlanMetrics(plans)
  return { input, request, totalCount: instances.length, multiStop, plans, best: multiStop && stopOverlap ? { ...best, stopOverlap } : best }
}
