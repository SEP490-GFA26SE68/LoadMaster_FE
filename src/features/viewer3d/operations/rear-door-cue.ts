import type { VehicleConfig } from '@/domain/models'
import { SCENE_SCALE, type Vec3 } from '../scene/units'

type Bay = Pick<VehicleConfig, 'innerLengthCm' | 'innerWidthCm' | 'innerHeightCm'>
export type ScreenPoint = readonly [x: number, y: number]

/** Khung nhãn hai dòng, px: rộng hơn chữ thật ở cả hai ngôn ngữ, để không phải đo DOM mỗi khung hình. */
export const CUE_LABEL = { width: 100, height: 52 }
const GAP_PX = 8
/** Từ độ dốc nhìn xuống nào (sin góc cao) mặt cửa chiếu phủ lên nhãn trên sàn, và từ đâu thì dời trọn quãng. Góc chéo 0,43, trước 0,65, trên 1. */
const TOP_VIEW_FROM = 0.7
const TOP_VIEW_FULL = 0.95

/**
 * Nhãn "Cửa sau / Hướng dỡ" và mũi tên hướng dỡ, trong hệ lòng thùng (đơn vị cảnh): `anchor` là điểm neo trên sàn sau cửa — nhãn căn giữa
 * theo chiều ngang, mép trên ở đó —, `door` bốn góc mặt cửa, `outside` hai điểm chỉ hướng ra ngoài.
 */
export function rearDoorCue(vehicle: Bay): { anchor: Vec3; door: Vec3[]; outside: [Vec3, Vec3] } {
  const x = vehicle.innerLengthCm * SCENE_SCALE, y = vehicle.innerHeightCm * SCENE_SCALE, z = vehicle.innerWidthCm * SCENE_SCALE
  return {
    anchor: [x + 0.7, 0.05, z / 2],
    door: [[x, 0, 0], [x, 0, z], [x, y, 0], [x, y, z]],
    outside: [[x, y / 2, z / 2], [x + 1, y / 2, z / 2]],
  }
}

/**
 * Chỗ nhãn đứng trên màn (px, cùng cách neo). Nhìn từ trên xuống, nóc thùng gần camera hơn nên mặt cửa chiếu trùm qua điểm neo trên sàn và
 * nhãn che kiện cuối: dời nhãn theo hướng dỡ tới khi cả khung nhãn nằm ngoài mặt cửa, dừng ở mép khung. Góc nhìn khác giữ nguyên điểm neo.
 */
export function placeRearDoorCue({ anchor, door, outside, frame, lookingDown }: {
  anchor: ScreenPoint; door: readonly ScreenPoint[]; outside: readonly ScreenPoint[]
  frame: { width: number; height: number }; lookingDown: number
}): ScreenPoint {
  const share = topViewShare(lookingDown)
  const [from, to] = [outside[0]!, outside[1]!]
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  if (share === 0 || length < 1e-6) return anchor
  const dx = (to[0] - from[0]) / length, dy = (to[1] - from[1]) / length
  const along = (x: number, y: number) => x * dx + y * dy
  const { width, height } = CUE_LABEL
  const near = along(anchor[0], anchor[1] + height / 2) - (Math.abs(dx) * width + Math.abs(dy) * height) / 2
  const shift = Math.max(0, Math.max(...door.map(([x, y]) => along(x, y))) + GAP_PX - near) * share
  return [
    clamp(anchor[0] + dx * shift, width / 2, frame.width - width / 2),
    clamp(anchor[1] + dy * shift, 0, frame.height - height),
  ]
}

function topViewShare(lookingDown: number): number {
  const t = clamp((lookingDown - TOP_VIEW_FROM) / (TOP_VIEW_FULL - TOP_VIEW_FROM), 0, 1)
  return t * t * (3 - 2 * t)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}
