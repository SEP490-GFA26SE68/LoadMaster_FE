import { roundKg } from '@/domain/geometry'
import type { OptimizationResult, VehicleConfig } from '@/domain/models'
import type { PlanMetrics } from '@/domain/plan-metrics'
import type { LoadPlan } from '@/features/optimization/load-plans-backend-api'
import type { SavedPlanMetrics } from './scene-types'

/** Chỉ số của phương án máy chủ đưa vào scene — hàm thuần, không tính lại số nào máy chủ đã tính. */

const volumeOf = (item: { lengthCm: number; widthCm: number; heightCm: number }) => item.lengthCm * item.widthCm * item.heightCm

/**
 * Chỉ số của phương án: phần trăm của máy chủ (không có thì tính từ chính các kiện đã xếp và xe); trọng tâm và tải trục chỉ
 * khi máy chủ trả. Thời gian chạy vắng thì `NaN` — bảng chỉ số bỏ dòng đó.
 */
export function resultMetricsOf(plan: LoadPlan, vehicle: VehicleConfig): OptimizationResult['metrics'] {
  const totalVehicleVolumeCm3 = volumeOf({ lengthCm: vehicle.innerLengthCm, widthCm: vehicle.innerWidthCm, heightCm: vehicle.innerHeightCm })
  const usedVolumeCm3 = plan.placements.reduce((sum, item) => sum + volumeOf(item), 0)
  const usedPayloadKg = roundKg(plan.placements.reduce((sum, item) => sum + item.weightKg, 0))
  const ratio = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0)
  return {
    totalVehicleVolumeCm3,
    usedVolumeCm3,
    volumeUtilizationPercent: plan.volumePercent ?? ratio(usedVolumeCm3, totalVehicleVolumeCm3),
    maxPayloadKg: vehicle.maxPayloadKg,
    usedPayloadKg,
    payloadUtilizationPercent: plan.payloadPercent ?? ratio(usedPayloadKg, vehicle.maxPayloadKg),
    placedCount: plan.placements.length,
    unplacedCount: plan.unplaced.length,
    runtimeMs: plan.computationMs ?? Number.NaN,
    ...(plan.centerOfGravityCm === null ? {} : { centerOfGravityCm: plan.centerOfGravityCm }),
    ...(plan.frontAxleLoadKg === null ? {} : { frontAxleLoadKg: plan.frontAxleLoadKg }),
    ...(plan.rearAxleLoadKg === null ? {} : { rearAxleLoadKg: plan.rearAxleLoadKg }),
  }
}

/** Bảng chỉ số máy chủ trả (`planMetrics`), mã kiện đổi sang mã trên khung 3D; kiện không có trên khung thì bỏ khỏi danh sách. */
export function savedMetricsOf(plan: LoadPlan, sceneIds: readonly string[]): SavedPlanMetrics {
  if (plan.metrics === null) return { metrics: null, absence: plan.manuallyEdited ? 'edited' : 'legacy' }
  const sceneIdOf = new Map(plan.placements.map((item, index) => [item.packageId, sceneIds[index] ?? item.id]))
  const { stops, restraint, ...rest } = plan.metrics
  const metrics: PlanMetrics = {
    ...rest,
    stops: stops.map((stop) => ({
      ...stop,
      unloadOrder: stop.unloadOrder === null ? null : stop.unloadOrder.flatMap((id) => sceneIdOf.get(id) ?? []),
    })),
    restraint: restraint === null ? null : {
      ...restraint,
      packages: restraint.packages.flatMap((item) => {
        const id = sceneIdOf.get(item.packageInstanceId)
        return id === undefined ? [] : [{ ...item, packageInstanceId: id }]
      }),
    },
  }
  return { metrics, absence: null }
}

/**
 * Thứ tự dỡ của cả xe theo mã trên khung 3D (từ 1), ghép từ thứ tự dỡ từng điểm của máy chủ. Rỗng khi có điểm máy chủ không tính được
 * hoặc thiếu kiện: Planner dùng thứ tự gợi ý và nói rõ như vậy.
 */
export function unloadingOrderOf(saved: SavedPlanMetrics, placed: number): ReadonlyMap<string, number> {
  const orders = (saved.metrics?.stops ?? []).toSorted((a, b) => a.stop - b.stop).map(({ unloadOrder }) => unloadOrder)
  if (orders.some((order) => order === null)) return new Map()
  const ids = orders.flatMap((order) => order ?? [])
  return ids.length === placed && new Set(ids).size === placed ? new Map(ids.map((id, index) => [id, index + 1])) : new Map()
}
