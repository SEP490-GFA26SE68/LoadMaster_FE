import type { VehicleConfig } from '@/domain/models'
import type { LoadPlan } from '@/features/optimization/load-plans-backend-api'
import { backendPlacementIds, backendPlanScene, type BackendSceneStop } from '@/features/viewer3d/backend-plan-scene'
import type { ViewerSceneModel } from '@/features/viewer3d/scene-types'
import { cargoTraitsOf } from '@/types/cargo-traits'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { ServerLoadingSession } from './warehouse-server-api'
import { positionGuide } from './warehouse-position-guide'

export type ServerSessionScene = {
  readonly model: ViewerSceneModel
  /** Mã số placement của máy chủ → mã của kiện trên khung 3D. */
  readonly sceneIdOf: ReadonlyMap<string, string>
  /** Kiểu thân xe của phiên (`bodyStyle` của máy chủ) cho `PositionViewer`; vắng là khung tự chọn dáng. Không vào `model.vehicle`. */
  readonly vehicleBodyStyle: VehicleBodyStyle | undefined
}

/**
 * Hàm thuần: phiên xếp của máy chủ thành snapshot cho khung 3D của kho — lòng thùng, cửa và chỗ từng kiện (cm) theo phương án đã duyệt.
 * `null` khi phiên không đủ dữ liệu để vẽ đúng: máy chủ không trả lòng thùng, hoặc có kiện không mang số điểm giao (màu kiện theo điểm
 * giao). Khối lượng kiện và tải trọng xe lấy từ phiên; máy chủ không trả thì là 0 (khung kho không hiện tải trọng, như kho mẫu).
 */
export function serverSessionScene(session: ServerLoadingSession): ServerSessionScene | null {
  const { box } = session
  if (box === null || session.placements.length === 0 || !session.loadPlanId || session.approved === false || session.stale === true) return null
  if (session.obstacles == null) return null
  if (session.placements.some((p) => { const guide = positionGuide(box, p); return guide.issue !== null || guide.axes === null || !Number.isInteger(p.sequence) || p.sequence < 1 })) return null
  if (session.placements.some((item) => item.stopSequence === null || item.stopSequence < 1)) return null
  const stops = new Map<number, BackendSceneStop>()
  for (const item of session.placements) {
    const sequence = item.stopSequence ?? 0
    if (!stops.has(sequence)) stops.set(sequence, { id: `stop-${sequence}`, sequence, name: item.stopName ?? '', deadline: null })
  }
  const plan: LoadPlan = {
    id: session.loadPlanId, tripId: session.tripId, jobId: null, label: null, algorithmName: null, runAlgorithm: null, computationMs: null, name: null,
    volumePercent: null, payloadPercent: null, approved: session.approved ?? true, approvedByName: null, centerOfGravityCm: null, frontAxleLoadKg: null,
    rearAxleLoadKg: null, manuallyEdited: false, stale: false, planType: null, complete: null, metrics: null, unfit: null, unplaced: [],
    placements: session.placements.map((item) => ({
      id: item.id,
      packageId: item.packageId ?? item.id,
      code: item.packageCode ?? item.barcode ?? item.packageId ?? item.id,
      weightKg: item.weightKg ?? 0,
      x: item.x, y: item.y, z: item.z,
      lengthCm: item.lengthCm, widthCm: item.widthCm, heightCm: item.heightCm,
      rotationType: item.rotation,
      step: item.sequence,
      pinned: false,
      stopId: null,
      stopSequence: item.stopSequence,
      ...cargoTraitsOf(item),
    })),
  }
  const vehicle: VehicleConfig = {
    id: session.tripId, name: session.vehicle, innerLengthCm: box.innerLengthCm, innerWidthCm: box.innerWidthCm, innerHeightCm: box.innerHeightCm,
    maxPayloadKg: session.maxPayloadKg ?? 0, doorWidthCm: box.doorWidthCm, doorHeightCm: box.doorHeightCm, doorPosition: 'REAR', clearanceCm: 0, obstacles: [...session.obstacles],
  }
  const model = backendPlanScene({ tripCode: session.code, plan, vehicle, stops: [...stops.values()] })
  const sceneIdOf = new Map([...backendPlacementIds(plan)].map(([sceneId, placementId]) => [placementId, sceneId]))
  return { model, sceneIdOf, vehicleBodyStyle: session.bodyStyle }
}
