import { expandPackages } from '@/domain/cargo'
import { checkStopReorder } from '@/domain/constraints'
import { planLabelAt, type OptimizationRequest, type OptimizationResult, type PlanLabel, type PlanObjective } from '@/domain/models'
import { planMetricsOf, type PlanMetrics } from '@/domain/plan-metrics'
import { UNLOAD_STOP } from '@/features/viewer3d/landing/story-timeline'
import type { CandidatePlan } from '@/services/optimization'

/**
 * Phương án khung 3D vẽ khi mở trang: B — gom theo điểm giao, đúng phương án mà chuyện "tới điểm nào lấy hàng điểm đó" kể. Chuyến mẫu
 * luôn cho đủ ba phương án (`landing-sample.test.ts` canh), nên nhãn của mục tiêu này cố định.
 */
export const DEFAULT_PLAN: PlanLabel = 'B'

/** Việc ở một điểm giao của một phương án, mọi số đọc từ chính các chỗ xếp của phương án đó. */
export type FirstStopFacts = {
  /** Kiện của điểm có chỗ trong thùng: số hộp dỡ ra ở điểm này. */
  readonly count: number
  /**
   * Kiện của điểm giao sau phải dời ra mới lấy được hàng của điểm này: hợp các kiện chắn lối dỡ (`checkStopReorder`, kiện giao muộn
   * hơn nằm giữa kiện của điểm và cửa sau, che kín hay một phần).
   */
  readonly moved: number
  /** Đoạn chiều dài thùng mà hàng của điểm chiếm, cm từ vách trước, và kiện xa cửa sau nhất; `null` khi điểm không có kiện nào. */
  readonly span: { readonly startCm: number; readonly endCm: number; readonly farthestCm: number } | null
}

/** Một phương án của bộ chọn: chỉ số để so (`bestPlanMetrics`, `id` là nhãn) và việc ở điểm giao đầu. */
export type LandingPlan = {
  readonly id: PlanLabel
  readonly objective: PlanObjective
  readonly result: OptimizationResult
  /** `null` khi phương án không xếp được kiện nào. */
  readonly metrics: PlanMetrics | null
  readonly firstStop: FirstStopFacts
}

/** Chỉ số của một phương án, tính từ chính cách xếp của lần chạy. */
export function resultMetrics(request: OptimizationRequest, result: Pick<OptimizationResult, 'placements'>): PlanMetrics | null {
  return planMetricsOf({ vehicle: request.vehicle, placements: result.placements, instances: expandPackages(request.packages).instances })
}

function stopsOf(request: OptimizationRequest): ReadonlyMap<string, number> {
  return new Map(expandPackages(request.packages).instances.map((instance) => [instance.packageInstanceId, instance.deliveryStop]))
}

/** Việc ở điểm giao `stop` của phương án: số kiện dỡ, số kiện chắn lối phải dời, đoạn thùng mà hàng của điểm chiếm. */
export function firstStopFacts(request: OptimizationRequest, result: OptimizationResult, stop = UNLOAD_STOP): FirstStopFacts {
  const stopOf = stopsOf(request)
  const rankOf = (id: string) => {
    const rank = stopOf.get(id)
    if (rank === undefined) throw new Error(`Không có điểm giao cho kiện ${id}`)
    return rank
  }
  const mine = result.placements.filter((placement) => rankOf(placement.packageInstanceId) === stop)
  const ids = new Set(mine.map((placement) => placement.packageInstanceId))
  const { blocked, partial } = checkStopReorder(result.placements.map((placement) => ({ placement, rank: rankOf(placement.packageInstanceId) })))
  const moved = new Set([...blocked, ...partial].filter((blockage) => ids.has(blockage.packageInstanceId)).flatMap((blockage) => blockage.blockerIds))
  const own = resultMetrics(request, result)?.stops.find((item) => item.stop === stop)
  return {
    count: mine.length,
    moved: moved.size,
    span: own ? { startCm: own.startXCm, endCm: own.endXCm, farthestCm: own.farthestFromDoorCm } : null,
  }
}

/** Các phương án của một lần chạy, theo thứ tự A · B · C của lần chạy. */
export function landingPlans(request: OptimizationRequest, plans: readonly CandidatePlan[]): LandingPlan[] {
  return plans.map(({ objective, result }, index): LandingPlan => ({
    id: planLabelAt(index),
    objective,
    result,
    metrics: resultMetrics(request, result),
    firstStop: firstStopFacts(request, result),
  }))
}
