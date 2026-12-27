import { planMetricsView } from '../plan-metrics-view'
import type { ScenePlacement, ViewerSceneModel } from '../scene-types'
import type { DriveCargo } from './drive-facts'

/**
 * Phần của phương án đang xem mà chuyến chạy cần, gọn để gửi sang luồng phụ. Phương án máy chủ đã lưu số ổn định thì chặng 1 dùng đúng số
 * đó — cùng số với bảng Chỉ số —, trừ khi người xem đã dời kiện.
 */
export function driveCargo(model: ViewerSceneModel, placements: readonly ScenePlacement[]): DriveCargo {
  const cargo = { vehicle: model.vehicle, stops: model.stops, placements }
  if (!model.savedMetrics) return cargo
  const { metrics, savedOnly } = planMetricsView(model, placements)
  return metrics?.restraint && !savedOnly ? { ...cargo, savedRestraint: metrics.restraint } : cargo
}
