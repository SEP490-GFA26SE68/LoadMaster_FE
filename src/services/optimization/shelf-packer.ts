import type { PackageInstance } from '@/domain/cargo'
import { effectiveOrientations, gt, orientDimensions } from '@/domain/geometry'
import type { PackagePlacement, UnplacedPackage, VehicleConfig } from '@/domain/models'
import type { OptimizationProgress } from './OptimizationService'
import { createShelves, type FixedCargo, type Lane, type Orientation } from './shelf-walls'

type ReasonCode = UnplacedPackage['reasonCode']

export type PackInput = {
  readonly vehicle: VehicleConfig
  /** Theo thứ tự xếp. */
  readonly instances: readonly PackageInstance[]
  readonly reasons: ReadonlyMap<string, ReasonCode>
  /** `settings.prioritizeLowCenterOfGravity`: mở cột mới trên sàn trước khi xếp chồng. */
  readonly lowCenterOfGravity: boolean
  /** Trần chiều cao của hàng, cm; vắng thì tới nóc thùng. Trần thấp buộc hàng trải ra sàn thay vì chồng lên. */
  readonly maxHeightCm?: number
  /** Kiện ghim (FE-BL-02): đứng yên, nằm đầu `placements` của kết quả; `instances` không chứa chúng. */
  readonly fixed?: readonly FixedCargo[]
  readonly onProgress?: (progress: OptimizationProgress) => void
}

export type Packed = { readonly placements: PackagePlacement[]; readonly unplaced: UnplacedPackage[] }

/** Các hướng đặt của kiện đưa được qua cửa. */
export function doorOrientations(vehicle: VehicleConfig, instance: PackageInstance): Orientation[] {
  return effectiveOrientations(instance)
    .map((code) => ({ code, dims: orientDimensions(instance, code) }))
    .filter(({ dims }) => !gt(dims.placedWidthCm + vehicle.clearanceCm, vehicle.doorWidthCm) && !gt(dims.placedHeightCm + vehicle.clearanceCm, vehicle.doorHeightCm))
}

/** Một lượt xếp trên thùng trống: giữ lý do của kiện ở lại, báo tiến độ. */
function createRun({ vehicle, instances, reasons, lowCenterOfGravity, maxHeightCm, fixed, onProgress }: PackInput) {
  const shelves = createShelves(vehicle, { lowCenterOfGravity, maxHeightCm, fixed })
  const unplaced: UnplacedPackage[] = []
  let settled = 0
  const rejectionOf = (lane: Lane, instance: PackageInstance): ReasonCode | undefined => {
    // Lý do biết trước (kiểm request, dành tải), rồi mới tìm chỗ
    const known = reasons.get(instance.packageInstanceId)
    if (known !== undefined) return known
    if (gt(shelves.usedKg() + instance.weightKg, vehicle.maxPayloadKg)) return 'OVER_PAYLOAD'
    const outcome = shelves.attempt(lane, instance, doorOrientations(vehicle, instance))
    if (outcome.placed) return undefined
    return outcome.stackingRejected ? 'STACKING_VIOLATION' : 'NO_SPACE'
  }
  return {
    lane: shelves.lane,
    /** Xếp một kiện vào dải; không có chỗ thì kiện ở lại kèm lý do. */
    pack(lane: Lane, instance: PackageInstance): void {
      const reasonCode = rejectionOf(lane, instance)
      if (reasonCode !== undefined) unplaced.push({ packageInstanceId: instance.packageInstanceId, message: reasonCode, reasonCode })
      settled += 1
      if (settled % 25 === 0 || settled === instances.length) onProgress?.({ placed: settled, total: instances.length })
    },
    result: (): Packed => ({ placements: shelves.placements, unplaced }),
  }
}

/** Một dải liền từ vách trong ra cửa, kiện theo đúng thứ tự `instances` — hàng dồn sát, chiều dài dùng ngắn. */
export function packWholeLane(input: PackInput): Packed {
  const run = createRun(input)
  const lane = run.lane(0)
  for (const instance of input.instances) run.pack(lane, instance)
  return run.result()
}

/**
 * Mỗi điểm giao một dải riêng: `instances` đã gom theo điểm giao, điểm giao cuối trước; dải của điểm kế tiếp mở ngay sau chỗ dải
 * trước kết thúc, nên hàng của hai điểm giao không lẫn chiều dài với nhau. Tốn chỗ hơn một dải liền (vách cuối của mỗi điểm có thể
 * chưa đầy), nên có thể còn kiện ở lại mà dải liền xếp được.
 */
export function packByStop(input: PackInput): Packed {
  const run = createRun(input)
  let lane = run.lane(0)
  let stop: number | undefined
  for (const instance of input.instances) {
    if (stop !== undefined && instance.deliveryStop !== stop) lane = run.lane(lane.wall.xCm + lane.wall.depthCm)
    stop = instance.deliveryStop
    run.pack(lane, instance)
  }
  return run.result()
}
