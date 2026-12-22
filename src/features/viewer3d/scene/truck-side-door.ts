import { scale, TOP_BAND, type ContainerBox, type Face, type QuadWriter, type Rect, type Rgb } from './container-structure'
import { paintArea } from './face-paint'

/**
 * Cửa hông của thùng kín: một cửa hẹp đóng kín gần đầu thùng, trên vách z = 0. Đó là **bên phải của xe** (bên lề đường): cabin ở phía
 * x âm nên người lái nhìn về −x và tay phải là −z, dù code gọi mặt này là `left`.
 *
 * **Chỉ là hình**: hệ thống không biết xe nào có cửa hông và bộ tối ưu chỉ dùng cửa sau, nên không nhãn, không số, không gợi ý lối dỡ.
 * Cửa là màu đỉnh trên chính mặt trong của vách nên biến mất cùng vách khi vách đứng gần camera. Thuần, không Three.js.
 */
export type SideDoorColors = { readonly wall: Rgb; readonly trim: Rgb; readonly metal: Rgb }

const FROM_FRONT = 0.35
const WIDTH = 0.8
const SILL = 0.06
const MAX_HEIGHT = 1.8
/** Thùng ngắn hơn, hoặc cửa chỉ cao được tới đây, thì không vẽ cửa hông. */
const MIN_LENGTH = 2.4
const MIN_HEIGHT = 1.3
const FRAME = 0.05
const SEAM = 0.015

/** Ô cửa trên vách: u dọc thùng từ vách trước, v từ sàn. Nằm giữa trụ góc và đà nóc vẽ trên vách. */
export function sideDoor({ length, height }: ContainerBox): Rect | null {
  const tall = Math.min(MAX_HEIGHT, height - TOP_BAND - SILL * 2)
  if (length < MIN_LENGTH || tall < MIN_HEIGHT) return null
  return { u0: FROM_FRONT, u1: FROM_FRONT + WIDTH, v0: SILL, v1: SILL + tall }
}

/** Khung cửa, đường mí, cánh phẳng (vách quanh nó có gân), ba bản lề ở mép trước, thanh khoá đứng và tay gạt ở mép kia. */
export function paintSideDoor(out: QuadWriter, face: Face, door: Rect, { wall, trim, metal }: SideDoorColors) {
  const inset = (by: number): Rect => ({ u0: door.u0 + by, u1: door.u1 - by, v0: door.v0 + by, v1: door.v1 - by })
  const at = (k: number) => door.v0 + (door.v1 - door.v0) * k
  const plate = (u0: number, u1: number, v: number, half: number) => ({ u0, u1, v0: v - half, v1: v + half, color: metal })
  const bar = door.u1 - 0.15
  paintArea(out, face, door, scale(trim, 1.3), [
    { ...inset(FRAME), color: scale(wall, 0.5) },
    { ...inset(FRAME + SEAM), color: scale(wall, 1.22) },
    ...[0.12, 0.5, 0.88].map((k) => plate(door.u0 + 0.01, door.u0 + 0.12, at(k), 0.035)),
    { u0: bar - 0.0125, u1: bar + 0.0125, v0: door.v0 + 0.01, v1: door.v1 - 0.01, color: metal },
    ...[door.v0 + 0.03, door.v1 - 0.03].map((v) => plate(bar - 0.035, bar + 0.035, v, 0.018)),
    plate(bar - 0.17, bar + 0.02, at(0.46), 0.02),
  ])
}
