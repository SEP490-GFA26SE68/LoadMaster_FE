import { axleLoadsOf } from '@/domain/metrics'
import type { VehicleConfig } from '@/domain/models'
import { clamp01, smoothstep } from '../scene/easing'
import type { TruckLayout } from '../scene/truck-layout'
import type { ScenePlacement } from '../scene-types'
import { spanAt } from './drive-timeline'
import type { DriveMotion } from './drive-timeline'
import type { DriveStop, DriveTimeline } from './drive-types'

/** Cầu chở đúng giới hạn thì thân lún chừng này mét. Hình minh hoạ, không bao giờ hiện thành số. */
const SAG_AT_LIMIT_M = 0.05
/** Chở quá giới hạn thì thân lún thêm tối đa 20 %. */
const SAG_MAX_SHARE = 1.2

/** Mét, dương là lún xuống. */
export type AxleSag = { readonly front: number; readonly rear: number }
const LEVEL: AxleSag = { front: 0, rear: 0 }

type AxleVehicle = Pick<VehicleConfig, 'axles' | 'frontAxleLimitKg' | 'rearAxleLimitKg'>

/** Thiếu trục hay thiếu một giới hạn thì thân nằm ngang: nghiêng theo một cầu là nói điều không biết. */
export function axleSag(axles: ReturnType<typeof axleLoadsOf>): AxleSag {
  if (axles.status !== 'computed' || !axles.front.limitKg || !axles.rear.limitKg) return LEVEL
  const sag = (loadKg: number, limitKg: number) => SAG_AT_LIMIT_M * Math.min(SAG_MAX_SHARE, Math.max(0, loadKg / limitKg))
  return { front: sag(axles.front.loadKg, axles.front.limitKg), rear: sag(axles.rear.loadKg, axles.rear.limitKg) }
}

/** Độ lún của từng chặng theo hàng còn trên xe; phần tử cuối là xe đã dỡ hết. */
export function tripSags(
  vehicle: AxleVehicle, placements: readonly ScenePlacement[], stops: readonly Pick<DriveStop, 'order'>[],
): readonly AxleSag[] {
  const byId = new Map(placements.map((placement) => [placement.id, placement]))
  let totalKg = 0, momentKgCm = 0
  const load = (placement: ScenePlacement, sign: 1 | -1) => {
    totalKg += sign * placement.weightKg
    momentKgCm += sign * placement.weightKg * (placement.position.x + placement.lengthCm / 2)
  }
  for (const placement of placements) load(placement, 1)
  const now = () => axleSag(axleLoadsOf(vehicle, totalKg > 1e-6 ? { totalKg, centerXCm: momentKgCm / totalKg } : { totalKg: 0 }))
  const sags = [now()]
  for (const { order } of stops) {
    for (const id of order) load(byId.get(id)!, -1)
    sags.push(now())
  }
  return sags
}

/** Độ lún ở mốc `ms`: chìm xuống trong lúc đóng cửa lần đầu, đổi sang mức của chặng sau ở đoạn `settle` của mỗi điểm. */
export function sagAt(timeline: DriveTimeline, ms: number, sags: readonly AxleSag[]): AxleSag {
  const { phase, stopIndex, from, to } = spanAt(timeline, ms)
  const here = sags[stopIndex] ?? LEVEL, next = sags[stopIndex + 1] ?? LEVEL
  if (phase === 'finish') return next
  const [start, end] = phase === 'settle' ? [here, next] : phase === 'shut' && stopIndex === 0 ? [LEVEL, here] : [here, here]
  if (start === end) return here
  const share = smoothstep(clamp01((ms - from) / (to - from)))
  return { front: start.front + (end.front - start.front) * share, rear: start.rear + (end.rear - start.rear) * share }
}

/** Điểm chạm đất giữa hai cầu, giữa bề ngang xe: thân chúi và ngả quanh điểm này nên không trượt khỏi bánh. */
export type BodyPivot = { readonly x: number; readonly groundY: number; readonly z: number; readonly wheelbase: number }

export function bodyPivot(layout: Pick<TruckLayout, 'axles' | 'groundY' | 'box'>): BodyPivot {
  const front = layout.axles[0]!.x
  const others = layout.axles.slice(1)
  const rear = others.length ? others.reduce((sum, axle) => sum + axle.x, 0) / others.length : layout.box.length
  return { x: (front + rear) / 2, groundY: layout.groundY, z: layout.box.width / 2, wheelbase: rear - front }
}

/** Phần của `Object3D` mà tư thế ghi vào. */
type Posed = { position: { set(x: number, y: number, z: number): unknown }; rotation: { set(x: number, y: number, z: number): unknown } }

/** Ghi tư thế của nhóm thân xe: lún theo tải, chúi và ngả quanh `pivot`, nhún theo mặt đường. Không cấp phát: chạy mỗi khung hình. */
export function writeBodyPose(
  body: Posed, { x, groundY, z, wheelbase }: BodyPivot, sag: AxleSag, { pitch, roll, bounce }: Pick<DriveMotion, 'pitch' | 'roll' | 'bounce'>,
): void {
  // Đuôi lún sâu hơn đầu thì mũi xe ngẩng lên: quay âm quanh trục z
  const tilt = pitch + Math.atan((sag.front - sag.rear) / wheelbase)
  const cosZ = Math.cos(tilt), sinZ = Math.sin(tilt), cosX = Math.cos(roll), sinX = Math.sin(roll)
  const px = x * cosZ - groundY * sinZ, up = x * sinZ + groundY * cosZ
  body.rotation.set(roll, 0, tilt)
  body.position.set(x - px, groundY - (up * cosX - z * sinX) - (sag.front + sag.rear) / 2 + bounce, z - (up * sinX + z * cosX))
}
