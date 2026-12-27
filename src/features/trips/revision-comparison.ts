import { expandPackages } from '@/domain/cargo'
import type { PlanLabel, PlanObjective } from '@/domain/models'
import { planMetricsOf, type PlanMetrics } from '@/domain/plan-metrics'
import { isStale, openingRevision, type Revision, type Trip } from '@/lib/mock-db'

/**
 * Một bản đã lưu ở màn So sánh phương án (LM-051, D-37). Số lấy từ `result.metrics` của revision; `metrics` là bảng chỉ số chung, tính bằng
 * `planMetricsOf` của domain từ chính chỗ xếp và request của revision — cùng hàm với So sánh theo lần chạy và Planner.
 */
export type RevisionCardModel = {
  revision: Revision
  id: string
  jobId: string
  /** `null` khi chưa xếp kiện nào. */
  metrics: PlanMetrics | null
  volumeUtilizationPercent: number
  payloadUtilizationPercent: number
  placedCount: number
  unplacedCount: number
  isMockResult: boolean
  approved: boolean
  /** Chuyến đổi xe/kiện sau khi tạo revision này (D-31). */
  stale: boolean
  /**
   * Nhãn ứng viên A · B · C (FE-5b-05): revision do một lần chạy ba phương án tạo ra, hoặc bản duyệt dựng từ nó. Vắng với kết quả lưu
   * lẻ — lần chạy chỉ có một phương án.
   */
  candidate?: PlanLabel
  /** Mục tiêu của phương án khi có nhãn ứng viên. */
  objective?: PlanObjective
  /** Số thứ tự của kết quả lưu lẻ, từ 1; bản duyệt mang số của bản nguồn. Vắng khi có nhãn ứng viên. */
  savedNumber?: number
  /** Bản duyệt giữ nguyên chỗ xếp của bản nguồn còn trong danh sách: mọi chỉ số trùng bản nguồn. */
  sameAsSource: boolean
}

/** Thẻ theo thứ tự tạo, cũ trước — cùng thứ tự `listRevisions`, để đọc từ trái sang phải như dòng thời gian. */
export function revisionCards(trip: Pick<Trip, 'inputVersion'>, revisions: readonly Revision[]): RevisionCardModel[] {
  const plansOf = (runId: string) => revisions.filter((item) => item.runId === runId && item.approvedAt === undefined).length
  const isCandidate = (revision: Revision) => revision.run !== undefined && revision.runId !== undefined && plansOf(revision.runId) > 1
  const loose = revisions.filter((item) => item.approvedAt === undefined && !isCandidate(item))
  const savedNumberOf = (revision: Revision) => loose.findIndex((item) => item.id === revision.id || item.id === revision.sourceRevisionId) + 1
  return revisions.map((revision) => {
    const { vehicle, packages } = revision.request
    const { metrics, placements } = revision.result
    return {
      revision,
      id: revision.id,
      jobId: revision.jobId,
      metrics: planMetricsOf({ vehicle, placements, instances: expandPackages(packages).instances }),
      volumeUtilizationPercent: metrics.volumeUtilizationPercent,
      payloadUtilizationPercent: metrics.payloadUtilizationPercent,
      placedCount: metrics.placedCount,
      unplacedCount: metrics.unplacedCount,
      isMockResult: revision.result.isMockResult,
      approved: revision.approvedAt !== undefined,
      stale: isStale(revision, trip),
      sameAsSource: revision.approvedAt !== undefined && !revision.manuallyEdited && revisions.some((item) => item.id === revision.sourceRevisionId),
      ...(isCandidate(revision) && revision.run ? { candidate: revision.run.label, objective: revision.run.objective } : { savedNumber: savedNumberOf(revision) }),
    }
  })
}

/** Revision chọn sẵn khi mở màn, cùng quy tắc Planner dùng khi không có `?revision=` (`openingRevision` của kho). */
export function defaultRevisionId(revisions: readonly Revision[]): string | undefined {
  return openingRevision(revisions)?.id
}

/** Các bản gom theo lần chạy đã tạo ra chúng, cũ trước; bản duyệt đứng cùng nhóm với phương án gốc. */
export function runGroups(cards: readonly RevisionCardModel[]): [RevisionCardModel, ...RevisionCardModel[]][] {
  const groups = new Map<string, [RevisionCardModel, ...RevisionCardModel[]]>()
  for (const card of cards) {
    const key = card.revision.runId ?? card.jobId
    const group = groups.get(key)
    if (group) group.push(card)
    else groups.set(key, [card])
  }
  return [...groups.values()]
}

/** Mọi bản chạy cùng một bộ thiết lập. */
export function sameSettings(cards: readonly RevisionCardModel[]): boolean {
  return new Set(cards.map(({ revision: { request: { settings } } }) => JSON.stringify([
    settings.method, settings.enforceLifo, settings.prioritizeLowCenterOfGravity, settings.timeLimitSeconds, settings.randomSeed ?? null,
  ]))).size <= 1
}
