import { gt, lt } from '@/domain/geometry'
import { deadlineStatus } from '@/domain/routing'
import type { UnplacedPackage, VehicleConfig } from '@/domain/models'
import type { LoadPlan, LoadPlacement } from '@/features/optimization/load-plans-backend-api'
import { allowedOrientationsOf, baseDimensionsOf, engineInputOf, orientationOf } from './backend-plan-engine'
import { resultMetricsOf, savedMetricsOf, unloadingOrderOf } from './backend-plan-metrics'
import { packagingSurface } from './scene-packaging'
import type { ScenePlacement, SceneStop, SceneUnplaced, ViewerSceneModel } from './scene-types'

/**
 * Phương án của máy chủ (`LoadPlanDetailResponse`, đã đổi ở `load-plan-dto.ts`) thành snapshot của engine 3D — hàm thuần. Cm giữ nguyên;
 * kết quả của máy chủ không mang MOCK RESULT. Đầu vào constraint engine dựng từ chính các kiện đã xếp (mỗi chỗ xếp một instance mang mã
 * của khung 3D, hướng đặt được phép theo `allowedRotations` của máy chủ, có thể xếp chồng, diện tích tựa tối thiểu mặc định) để Planner chỉnh tay và kiểm trước khi gửi
 * "Duyệt bản chỉnh" — máy chủ kiểm lại. Bảng chỉ số (`savedMetrics`) và thứ tự dỡ là của máy chủ; phương án không có thì Planner nói không
 * có chỉ số và dùng thứ tự dỡ gợi ý, có ghi rõ. Máy chủ không trả độ dễ vỡ, bao bì; số máy chủ không trả thì vắng.
 */

/** Điểm giao của chuyến theo máy chủ (`TripStopResponse`). */
export type BackendSceneStop = {
  readonly id: string
  readonly sequence: number
  readonly name: string
  /** ISO 8601. */
  readonly deadline: string | null
  /** Giờ đến dự kiến của tuyến máy chủ đã tối ưu (ISO 8601); `null` khi chưa tối ưu tuyến. */
  readonly plannedArrival?: string | null
}

const UNPLACED_REASONS: Readonly<Record<string, UnplacedPackage['reasonCode']>> = {
  OVER_WEIGHT: 'OVER_PAYLOAD',
  WEIGHT_LIMIT_EXCEEDED: 'OVER_PAYLOAD',
  PAYLOAD_EXCEEDED: 'OVER_PAYLOAD',
  OUT_OF_SPACE: 'NO_SPACE',
  VOLUME_EXCEEDED: 'NO_SPACE',
  NO_FEASIBLE_SPACE: 'NO_SPACE',
  DOES_NOT_FIT_DIMENSIONS: 'NO_ALLOWED_ORIENTATION',
  ORIENTATION_NOT_ALLOWED: 'NO_ALLOWED_ORIENTATION',
  STACKING_CONFLICT: 'STACKING_VIOLATION',
  STACK_PRESSURE_EXCEEDED: 'STACKING_VIOLATION',
  STACKING_WEIGHT_EXCEEDED: 'STACKING_VIOLATION',
  LIFO_BLOCK: 'LIFO_VIOLATION',
  LIFO_BLOCKED: 'LIFO_VIOLATION',
  MULTI_DROP_LIFO_VIOLATION: 'LIFO_VIOLATION',
  PACKAGE_CANNOT_PASS_DOOR: 'DOOR_TOO_SMALL',
  CONSTRAINT_VIOLATED: 'CONSTRAINT_VIOLATED',
}

function reasonCodeOf(item: LoadPlan['unplaced'][number]): UnplacedPackage['reasonCode'] {
  for (const code of item.violatedConstraints ?? []) {
    const mapped = UNPLACED_REASONS[code]
    if (mapped && mapped !== 'CONSTRAINT_VIOLATED') return mapped
  }
  return (item.reason === null ? undefined : UNPLACED_REASONS[item.reason]) ?? 'UNKNOWN'
}

/** Số điểm giao của kiện theo chuyến; `undefined` khi kiện không gắn được điểm nào của chuyến (lỗi dữ liệu của máy chủ). */
function stopNumberOf(placement: LoadPlacement, sequenceById: ReadonlyMap<string, number>): number | undefined {
  const number = placement.stopSequence ?? (placement.stopId === null ? undefined : sequenceById.get(placement.stopId))
  return number === undefined || number < 1 ? undefined : number
}

/**
 * Mã các kiện của phương án không gắn được điểm giao nào của chuyến. Nơi dựng scene kiểm trước và hiện lỗi có câu: màu và thứ tự dỡ của
 * kiện đều theo điểm giao nên không vẽ phương án như vậy. `backendPlanScene` không ném lỗi — nó chạy ngay lúc vẽ màn.
 */
export function unknownStopCodes(plan: LoadPlan, stops: readonly BackendSceneStop[]): string[] {
  const sequenceById = new Map(stops.map((stop) => [stop.id, stop.sequence]))
  return plan.placements.filter((item) => stopNumberOf(item, sequenceById) === undefined).map((item) => item.code || item.id)
}

/** Mọi kiện đã xếp của phương án nằm trọn trong lòng thùng của xe (cm, so qua `EPSILON`). */
export function planFitsVehicle(plan: LoadPlan, vehicle: VehicleConfig): boolean {
  const within = (start: number, size: number, limit: number) => !lt(start, 0) && !gt(start + size, limit)
  return plan.placements.every((item) => within(item.x, item.lengthCm, vehicle.innerLengthCm)
    && within(item.y, item.widthCm, vehicle.innerWidthCm) && within(item.z, item.heightCm, vehicle.innerHeightCm))
}

/**
 * Phương án đem vẽ trên xe hiện tại của chuyến. Máy chủ không trả xe của phương án (`LoadPlanDetailResponse` không có mã hay kích thước
 * xe), chỉ cờ `stale`; Planner đọc xe **hiện tại** (`/vehicle-config`). Phương án lỗi thời mà kiện không còn vừa lòng thùng xe này là
 * phương án tính cho xe trước khi đổi xe: không đặt kiện nào vào xe mới (kiện sẽ trồi khỏi thùng) — `otherVehicle` để màn nói lý do.
 * Kiện chưa xếp vẫn giữ.
 */
export function planShownOn(plan: LoadPlan, vehicle: VehicleConfig): { plan: LoadPlan; otherVehicle: boolean } {
  if (!plan.stale || planFitsVehicle(plan, vehicle)) return { plan, otherVehicle: false }
  return { plan: { ...plan, placements: [], metrics: null }, otherVehicle: true }
}

/**
 * Mã của từng placement trên khung 3D theo thứ tự `plan.placements`: nhãn kiện đọc mã của placement, nên dùng mã kiện khi nó duy nhất
 * trong phương án, không thì mã placement của máy chủ.
 */
function sceneIdsOf(plan: LoadPlan): string[] {
  const codeCount = new Map<string, number>()
  for (const item of plan.placements) codeCount.set(item.code, (codeCount.get(item.code) ?? 0) + 1)
  return plan.placements.map((item) => (item.code !== '' && codeCount.get(item.code) === 1 ? item.code : item.id))
}

/** Mã trên khung 3D → mã số placement của máy chủ (để ghim / bỏ ghim kiện đang chọn). */
export function backendPlacementIds(plan: LoadPlan): ReadonlyMap<string, string> {
  const sceneIds = sceneIdsOf(plan)
  return new Map(plan.placements.map((item, index) => [sceneIds[index] ?? item.id, item.id]))
}

export function backendPlanScene({ tripCode, plan, vehicle, stops }: {
  /** Mã chuyến trên URL. */
  tripCode: string
  plan: LoadPlan
  vehicle: VehicleConfig
  stops: readonly BackendSceneStop[]
}): ViewerSceneModel {
  const ordered = [...stops].sort((a, b) => a.sequence - b.sequence)
  const sequenceById = new Map(ordered.map((stop) => [stop.id, stop.sequence]))
  const sceneIds = sceneIdsOf(plan)
  const savedMetrics = savedMetricsOf(plan, sceneIds)
  const unloadingOrder = unloadingOrderOf(savedMetrics, plan.placements.length)
  const allowedById = new Map(plan.placements.map((item, index) =>
    [sceneIds[index] ?? item.id, Object.freeze(allowedOrientationsOf(item, orientationOf(item.rotationType)))] as const))
  // Kiện không gắn được điểm giao (`unknownStopCodes`) bị bỏ khỏi scene thay vì ném lỗi giữa lúc vẽ; nơi gọi đã kiểm và báo trước
  const placements = plan.placements.flatMap((item, index): ScenePlacement[] => {
    const orientation = orientationOf(item.rotationType)
    const stop = stopNumberOf(item, sequenceById)
    if (stop === undefined) return []
    const position = Object.freeze({ x: item.x, y: item.y, z: item.z })
    return [Object.freeze({
      id: sceneIds[index] ?? item.id,
      packageId: item.packageId,
      name: item.code,
      stop,
      lengthCm: item.lengthCm,
      widthCm: item.widthCm,
      heightCm: item.heightCm,
      weightKg: item.weightKg,
      position,
      step: item.step,
      unloadingOrder: unloadingOrder.get(sceneIds[index] ?? item.id) ?? 0,
      orientation,
      packaging: packagingSurface(item.packagingKind),
      fragilityLevel: 'NONE',
      fragile: false,
      stackable: true,
      pinned: item.pinned,
      supportRatio: 1,
      constraintWarnings: Object.freeze([]),
      ...(item.why ? { why: item.why } : {}),
    })]
  })
  const unplaced = plan.unplaced.map((item): SceneUnplaced => Object.freeze({
    id: `unplaced-${item.packageId}`,
    packageId: item.packageId,
    name: item.code,
    stop: 0,
    lengthCm: item.size?.lengthCm ?? 0,
    widthCm: item.size?.widthCm ?? 0,
    heightCm: item.size?.heightCm ?? 0,
    weightKg: item.weightKg ?? 0,
    reasonCode: reasonCodeOf(item),
    ...(item.violatedConstraints?.length ? { solverConstraints: item.violatedConstraints } : {}),
    ...(item.size === null || item.weightKg === null ? { detailUnknown: true } : {}),
  }))
  const metrics = resultMetricsOf(plan, vehicle)
  return Object.freeze({
    tripId: tripCode,
    vehicle,
    fillRate: metrics.volumeUtilizationPercent,
    stops: Object.freeze(ordered.map((stop): SceneStop => Object.freeze({
      number: stop.sequence,
      name: stop.name,
      packageCount: placements.filter((item) => item.stop === stop.sequence).length,
      ...(stop.deadline === null ? {} : { deadline: stop.deadline }),
      ...(stop.plannedArrival ? { eta: stop.plannedArrival } : {}),
      ...(stop.plannedArrival && stop.deadline ? { deadlineStatus: deadlineStatus(stop.plannedArrival, stop.deadline) } : {}),
    }))),
    placements: Object.freeze(placements),
    unplaced: Object.freeze(unplaced),
    placementById: new Map(placements.map((item) => [item.id, item])),
    baseDimensionsById: new Map(placements.map((item) => [item.id, Object.freeze(baseDimensionsOf(item, item.orientation))])),
    orientationRulesById: new Map(placements.map((item) => [item.id, Object.freeze({
      allowedOrientations: allowedById.get(item.id) ?? [item.orientation], keepUpright: false,
    })])),
    isMockResult: false,
    ordersRecomputed: false,
    engineInput: engineInputOf(placements, vehicle, allowedById),
    metrics,
    savedMetrics,
    revision: Object.freeze({
      id: plan.id,
      jobId: plan.jobId ?? plan.id,
      method: plan.algorithmName ?? '',
      approved: plan.approved,
      approvedAt: null,
      manuallyEdited: plan.manuallyEdited,
      stale: plan.stale,
    }),
  })
}

