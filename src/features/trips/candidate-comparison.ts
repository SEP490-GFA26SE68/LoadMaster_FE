import { expandPackages } from '@/domain/cargo'
import type { PlanLabel, PlanObjective } from '@/domain/models'
import { planMetricsOf, type PlanMetrics } from '@/domain/plan-metrics'
import { isStale, type OptimizationRun, type Revision, type Trip } from '@/lib/mock-db'

/**
 * Một thẻ của màn so sánh các phương án của một lần chạy (FE-5b-06, D-77). Chỉ số (`metrics`) tính bằng `planMetricsOf` của domain từ chính
 * chỗ xếp và request của revision — cùng hàm với bảng chỉ số của Planner và của trang giới thiệu.
 */
export type CandidateCardModel = {
  id: string
  revision: Revision
  jobId: string
  objective: PlanObjective
  label: PlanLabel
  /** `null` khi chưa xếp kiện nào. */
  metrics: PlanMetrics | null
  placedCount: number
  unplacedCount: number
  runtimeMs: number
  isMockResult: boolean
  /** Chuyến đổi xe / kiện / thứ tự điểm sau lần chạy (D-31). */
  stale: boolean
  /** Revision đã duyệt dựng từ phương án này, cũ trước. */
  approvedAs: string[]
}

/**
 * Thẻ của các phương án (một tới ba) của một lần chạy, theo thứ tự A · B · C của `run.plans`. `revisions` là mọi revision của chuyến (để
 * biết phương án nào đã có bản duyệt). Phương án mà kho không còn revision thì bỏ qua.
 */
export function candidateCards(trip: Pick<Trip, 'inputVersion'>, run: Pick<OptimizationRun, 'plans'>, revisions: readonly Revision[]): CandidateCardModel[] {
  return (run.plans ?? []).flatMap((plan): CandidateCardModel[] => {
    const revision = revisions.find((item) => item.id === plan.revisionId)
    if (revision === undefined) return []
    const { placements, metrics } = revision.result
    const { vehicle, packages } = revision.request
    return [{
      revision,
      id: revision.id,
      jobId: revision.jobId,
      objective: plan.objective,
      label: plan.label,
      metrics: planMetricsOf({ vehicle, placements, instances: expandPackages(packages).instances }),
      placedCount: metrics.placedCount,
      unplacedCount: metrics.unplacedCount,
      runtimeMs: metrics.runtimeMs,
      isMockResult: revision.result.isMockResult,
      stale: isStale(revision, trip),
      approvedAs: revisions.filter((item) => item.sourceRevisionId === revision.id && item.approvedAt !== undefined).map((item) => item.id),
    }]
  })
}
