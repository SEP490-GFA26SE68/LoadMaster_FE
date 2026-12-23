import type { Object3D, Vector3 } from 'three'
import { clamp01, smoothstep } from '../scene/easing'
import type { GroundFootprint } from '../scene/ground-plane'
import type { SceneRig } from '../scene/scene-rig'
import { LAMP, LAMP_COUNT, writeLampPowers } from './drive-lamps'
import { driveMotion, spanAt } from './drive-timeline'
import type { DriveMotion } from './drive-timeline'
import type { DrivePhase, DriveSpan, DriveTimeline } from './drive-types'
import { ROAD_LENGTH, roadPoint } from './road-geometry'
import { createRoadUniforms, type RoadUniforms } from './road-shader'
import { sagAt, writeBodyPose, type AxleSag, type BodyPivot } from './suspension'

/**
 * Chỗ ghi chung của "Chạy giả định": vòng khung hình ghi một lần mỗi khung (`writeDriveFrame`), mặt đường và đèn đọc trong cùng khung đó.
 * Một khung 3D một `DriveStage`: vật liệu giữ tham chiếu tới các ô này nên sống qua nhiều lượt chạy — mở lại chế độ không dịch shader lần nữa.
 */
export type DriveStage = {
  readonly road: RoadUniforms
  readonly lamps: number[]
  /** Chỗ của xe trên đường ở khung đang vẽ: quãng đã đi (mét) và độ cong của đường. */
  readonly place: { travelM: number; bend: number }
}

export const createDriveStage = (): DriveStage => ({ road: createRoadUniforms(), lamps: Array.from({ length: LAMP_COUNT }, () => 0), place: { travelM: 0, bend: 0 } })

/** Mặt đường thấp hơn mặt đất của cảnh nghỉ 4 cm: nằm dưới bến xếp dỡ, vạch kẻ của nó và mặt hứng bóng. */
export const ROAD_DROP = 0.04

/** Xe đang lăn bánh: bản đồ bóng giữ nguyên và đi theo thân xe (`shadow-follow`), không vẽ lại. */
const ROLLING: readonly DrivePhase[] = ['depart', 'cruise', 'corner', 'straight', 'brake']

/** Con đường hiện dần trong lúc hai cánh cửa khép lại ở kho. */
const roadShown = ({ phase, stopIndex, from, to }: DriveSpan, ms: number) =>
  phase === 'shut' && stopIndex === 0 ? smoothstep(clamp01((ms - from) / (to - from))) : 1

/** Ghi một thời điểm của kịch bản vào tay cầm của xe (thân, bánh, cửa, bóng) và uniform của đường, đèn. */
export function writeDriveFrame(rig: SceneRig, stage: DriveStage, { timeline, ms, seconds, still, frozenShadows, sags, pivot }: {
  timeline: DriveTimeline
  ms: number
  /** Giờ thật (giây), chỉ cho nhịp nháy đèn. */
  seconds: number
  still: boolean
  /** Máy yếu: thôi vẽ lại bóng cả lúc xe dừng. */
  frozenShadows: boolean
  sags: readonly AxleSag[]
  pivot: BodyPivot
}): DriveMotion {
  const span = spanAt(timeline, ms)
  const motion = driveMotion(timeline, ms)
  if (rig.body.current) writeBodyPose(rig.body.current, pivot, sagAt(timeline, ms, sags), motion)
  rig.wheels.value = motion.travelM
  rig.door.value = motion.doorOpen
  rig.shadows.locked = frozenShadows || ROLLING.includes(span.phase)
  writeLampPowers(stage.lamps, { span, ms, brakeLight: motion.brakeLight, seconds, still })
  const { uTravel, uBend, uPivot, uHead, uShow } = stage.road
  stage.place.travelM = motion.travelM
  stage.place.bend = motion.bend
  uTravel.value = motion.travelM % ROAD_LENGTH
  uBend.value = motion.bend
  uPivot.value.set(pivot.x, pivot.groundY - ROAD_DROP, pivot.z)
  uHead.value = stage.lamps[LAMP.head] ?? 0
  uShow.value = still ? 1 : roadShown(span, ms)
  return motion
}

/** Trả xe về đúng chỗ của cảnh nghỉ. */
export function restDrive(rig: SceneRig): void {
  rig.body.current?.position.set(0, 0, 0)
  rig.body.current?.rotation.set(0, 0, 0)
  rig.wheels.value = 0
  rig.door.value = null
  rig.shadows.locked = false
}

/** Máy quay ở bên nào của xe và đoạn đường nằm giữa hai bên: cảnh ven đường đứng trong đoạn đó mờ đi (`road-shader`). */
export function writeRoadView(out: Vector3, camera: { x: number; z: number }, pivot: BodyPivot, { x0, x1, halfWidth }: GroundFootprint): void {
  const at = pivot.x - camera.x
  out.set(Math.max(-1, Math.min(1, (camera.z - pivot.z) / (halfWidth * 3))), Math.min(at, pivot.x - x1), Math.max(at, pivot.x - x0))
}

/** Một vật đứng cạnh xe lúc xuất phát, sau khi xe đã đi `travelM`: lùi lại và quay theo mặt đường như một khối cứng. */
export function leaveBehind(object: Object3D, pivot: BodyPivot, travelM: number, bend: number): void {
  const { x, z, heading } = roadPoint(-travelM, 0, bend)
  const cos = Math.cos(heading), sin = Math.sin(heading)
  object.rotation.y = heading
  object.position.x = pivot.x + x - (cos * pivot.x + sin * pivot.z)
  object.position.z = pivot.z + z - (cos * pivot.z - sin * pivot.x)
}
