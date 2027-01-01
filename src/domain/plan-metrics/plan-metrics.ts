import type { PackageInstance } from '@/domain/cargo'
import { createPlacementLayout, supportRatio } from '@/domain/constraints'
import { roundCm, roundKg } from '@/domain/geometry'
import { axleLoadsOf, cargoMass } from '@/domain/metrics'
import type { PackagePlacement, VehicleConfig } from '@/domain/models'
import { restraintOf } from './restraint'
import type { PlanMetrics, PlanStopMetrics } from './types'

type StopSpan = Pick<PlanStopMetrics, 'stop' | 'startXCm' | 'endXCm'>

/** Phần chiều dài thùng đã dùng: mép xa vách trước nhất của hàng. */
export function usedLengthCm(placements: readonly PackagePlacement[]): number {
  return placements.reduce((end, { xCm, placedLengthCm }) => Math.max(end, xCm + placedLengthCm), 0)
}

/** Tổng đoạn lẫn nhau của từng cặp điểm giao liền nhau theo thứ tự giao (chỉ điểm có hàng). `spans` đã theo thứ tự giao. */
export function stopOverlapCm(spans: readonly StopSpan[]): number {
  return spans.slice(1).reduce((sum, span, index) => {
    const before = spans[index]!
    return sum + Math.max(0, Math.min(before.endXCm, span.endXCm) - Math.max(before.startXCm, span.startXCm))
  }, 0)
}

/** Kiện gốc của một placement; thiếu là lỗi lập trình (instance luôn sinh từ dòng kiện). */
function instanceOf(placement: PackagePlacement, instances: ReadonlyMap<string, PackageInstance>): PackageInstance {
  const instance = instances.get(placement.packageInstanceId)
  if (!instance) throw new Error(`Không có kiện gốc cho placement ${placement.packageInstanceId}`)
  return instance
}

/** Chỉ số từng điểm giao có hàng, theo thứ tự giao. */
export function stopMetricsOf(
  vehicle: Pick<VehicleConfig, 'innerLengthCm'>,
  placements: readonly PackagePlacement[],
  instances: ReadonlyMap<string, PackageInstance>,
): PlanStopMetrics[] {
  const byStop = new Map<number, PackagePlacement[]>()
  for (const placement of placements) {
    const { deliveryStop } = instanceOf(placement, instances)
    const items = byStop.get(deliveryStop)
    if (items) items.push(placement)
    else byStop.set(deliveryStop, [placement])
  }
  return [...byStop].toSorted(([a], [b]) => a - b).map(([stop, items]) => {
    const startXCm = Math.min(...items.map(({ xCm }) => xCm))
    return {
      stop,
      packageCount: items.length,
      weightKg: roundKg(items.reduce((sum, item) => sum + instanceOf(item, instances).weightKg, 0)),
      volumeCm3: items.reduce((sum, item) => sum + item.placedLengthCm * item.placedWidthCm * item.placedHeightCm, 0),
      startXCm: roundCm(startXCm),
      endXCm: roundCm(usedLengthCm(items)),
      farthestFromDoorCm: roundCm(vehicle.innerLengthCm - startXCm),
      unloadOrder: items.toSorted((a, b) => a.unloadingOrder - b.unloadingOrder).map(({ packageInstanceId }) => packageInstanceId),
    }
  })
}

export type PlanMetricsInput = {
  vehicle: VehicleConfig
  placements: readonly PackagePlacement[]
  /** Mọi instance của chuyến — cả kiện chưa xếp, để có tổng số kiện. */
  instances: readonly PackageInstance[]
}

/**
 * Bảng chỉ số của một phương án, tính từ chính cách xếp (kho mẫu, bản thử và trang phương án mẫu). Cùng định nghĩa với dịch vụ tối ưu
 * của máy chủ. Chưa xếp kiện nào thì không có chỉ số (`null`), không vẽ 0.
 */
export function planMetricsOf({ vehicle, placements, instances }: PlanMetricsInput): PlanMetrics | null {
  if (placements.length === 0) return null
  const byId = new Map(instances.map((instance) => [instance.packageInstanceId, instance]))
  const layout = createPlacementLayout(vehicle, placements)
  const stops = stopMetricsOf(vehicle, placements, byId)
  const mass = cargoMass(placements, (placement) => instanceOf(placement, byId).weightKg)
  const axles = axleLoadsOf(vehicle, { totalKg: mass.totalKg, centerXCm: mass.center?.x })
  const usedLength = usedLengthCm(placements)
  const volumeCm3 = stops.reduce((sum, stop) => sum + stop.volumeCm3, 0)
  return {
    usedLengthCm: roundCm(usedLength),
    usedLengthRatio: usedLength / vehicle.innerLengthCm,
    volumeFill: volumeCm3 / (vehicle.innerLengthCm * vehicle.innerWidthCm * vehicle.innerHeightCm),
    weightFill: vehicle.maxPayloadKg > 0 ? mass.totalKg / vehicle.maxPayloadKg : null,
    packedCount: placements.length,
    totalCount: instances.length,
    stopOverlapCm: roundCm(stopOverlapCm(stops)),
    weightHeightKgCm: Math.round(placements.reduce((sum, placement) => sum + instanceOf(placement, byId).weightKg * placement.zCm, 0)),
    minSupportRatio: placements.reduce((min, placement) => Math.min(min, supportRatio(placement, layout)), 1),
    stops,
    restraint: restraintOf(vehicle, placements),
    reference: {
      centerOfGravityCm: mass.center ? { x: roundCm(mass.center.x), y: roundCm(mass.center.y), z: roundCm(mass.center.z) } : null,
      frontAxleKg: axles.status === 'computed' ? roundKg(axles.front.loadKg) : null,
      rearAxleKg: axles.status === 'computed' ? roundKg(axles.rear.loadKg) : null,
    },
  }
}
