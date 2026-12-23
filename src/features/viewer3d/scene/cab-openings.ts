import type { CabSurface } from './cab-surface'
import type { P2 } from './van-shape'

/** Ô kính trên mặt cong cabin, toạ độ (s, y) của `CabSurface`: bốn góc ngược chiều kim đồng hồ nhìn từ ngoài vào. */
export interface CabOpening {
  readonly corners: readonly [P2, P2, P2, P2]
  readonly radius: number
}
export interface CabOpenings {
  readonly screen: CabOpening
  /** Bên z nhỏ rồi bên z lớn */
  readonly doors: readonly [CabOpening, CabOpening]
}

/** Cửa cabin dài tối đa chừng này; phần còn lại phía sau là vách sau cabin (xe nặng có khoang nghỉ). */
const DOOR_LENGTH = 1.05
/** Trụ A: từ hết góc bo tới mép ô cửa. */
const PILLAR = 0.05

/** Cửa cabin theo `s` (bên z lớn): khe trước và khe sau. */
export function cabDoor({ marks: [, corner, back] }: CabSurface): readonly [front: number, back: number] {
  return [corner + 0.01, Math.min(back - 0.12, corner + DOOR_LENGTH)]
}

export function cabOpenings(surface: CabSurface): CabOpenings {
  const { marks: [front, corner], beltY, shoulderY } = surface
  const box = (from: number, to: number, low: number, high: number, radius: number): CabOpening =>
    ({ corners: [[from, low], [to, low], [to, high], [from, high]], radius })
  // Kính gió ôm quá góc bo một nửa
  const wrap = front + (corner - front) * 0.5
  const [doorFront, doorBack] = cabDoor(surface)
  const [near, far] = [doorFront + PILLAR, doorBack - 0.09]
  const [low, high] = [beltY - 0.02, shoulderY - 0.03]
  return {
    screen: box(-wrap, wrap, beltY + 0.05, shoulderY - 0.02, 0.1),
    doors: [box(-far, -near, low, high, 0.08), box(near, far, low, high, 0.08)],
  }
}

/** Lưới của vỏ phải đi qua mọi mép ô: các cột s và hàng y đó. */
export function openingLines(openings: CabOpenings): { readonly s: readonly number[]; readonly y: readonly number[] } {
  const all = [openings.screen, ...openings.doors].flatMap(({ corners }) => corners)
  const only = (values: readonly number[]) => [...new Set(values)].sort((a, b) => a - b)
  return { s: only(all.map(([s]) => s)), y: only(all.map(([, y]) => y)) }
}

/** Ô lưới (s, y) có nằm trong một ô kính không. */
export function insideOpening({ screen, doors }: CabOpenings, s: number, y: number): boolean {
  return [screen, ...doors].some(({ corners: [[s0, y0], , [s1, y1]] }) => s > s0 && s < s1 && y > y0 && y < y1)
}
