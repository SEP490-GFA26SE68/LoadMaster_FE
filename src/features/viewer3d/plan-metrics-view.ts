import { expandPackages } from '@/domain/cargo'
import { planMetricsOf, type LoosePackage, type PlanMetrics } from '@/domain/plan-metrics'
import { toPackagePlacement } from './operations/unloading'
import type { ScenePlacement, ViewerSceneModel } from './scene-types'

/** Bảng chỉ số của bản đang xem ở Planner. */
export type PlanMetricsView = {
  readonly metrics: PlanMetrics | null
  /** Vì sao không có bảng chỉ số; `null` khi có. */
  readonly absence: 'edited' | 'legacy' | 'empty' | null
  /** Chỉ số do máy chủ tính cho phương án đã lưu, còn bản đang xem đã dời hoặc xoay kiện. */
  readonly savedOnly: boolean
  /** Kiện dễ đổ, dễ trượt theo mã trên khung 3D; kiện đã dời hay xoay so với bản đã tính thì không có. */
  readonly looseById: ReadonlyMap<string, LoosePackage>
}

const moved = (model: ViewerSceneModel, placement: ScenePlacement): boolean => {
  const source = model.placementById.get(placement.id)
  return source !== undefined && (source.position !== placement.position || source.orientation !== placement.orientation)
}

/**
 * Phương án của máy chủ dùng bảng chỉ số máy chủ đã lưu (`savedMetrics`), kho mẫu tính tại chỗ từ các chỗ xếp đang xem — kể cả bản đang
 * chỉnh tay. Không có số thì nói vì sao, không điền 0.
 */
export function planMetricsView(model: ViewerSceneModel, placements: readonly ScenePlacement[]): PlanMetricsView {
  if (model.savedMetrics) {
    const { metrics, absence } = model.savedMetrics
    const movedIds = new Set(placements.filter((placement) => moved(model, placement)).map(({ id }) => id))
    return {
      metrics, absence, savedOnly: metrics !== null && movedIds.size > 0,
      looseById: looseMap(metrics, movedIds),
    }
  }
  if (!model.engineInput || placements.length === 0) return { metrics: null, absence: 'empty', savedOnly: false, looseById: new Map() }
  const { vehicle, packages, instances } = model.engineInput
  const metrics = planMetricsOf({
    vehicle, placements: placements.map(toPackagePlacement), instances: [...(instances ?? expandPackages(packages).instances)],
  })
  return { metrics, absence: metrics === null ? 'empty' : null, savedOnly: false, looseById: looseMap(metrics) }
}

function looseMap(metrics: PlanMetrics | null, without: ReadonlySet<string> = new Set()): ReadonlyMap<string, LoosePackage> {
  const packages = metrics?.restraint?.packages ?? []
  return new Map(packages.filter(({ packageInstanceId }) => !without.has(packageInstanceId)).map((item) => [item.packageInstanceId, item]))
}
