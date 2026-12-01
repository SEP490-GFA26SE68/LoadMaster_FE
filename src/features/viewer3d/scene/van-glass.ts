import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { mergedFlat, patchOf, roundedOutline } from './van-mesh'
import type { P2, VanShape } from './van-shape'
import type { Side, VanSurface } from './van-surface'

/**
 * Kính và đèn pha của van — một draw bóng hơn nước sơn: kính gió cong theo mũi có viền đen, kính cửa trước (mép trước song song trụ A),
 * cửa sổ thứ hai khi cabin dài (HiAce), đèn pha ôm góc. Mỗi miếng nhô khỏi thân vài mi-li-mét nên không cần cắt vỏ.
 */

export interface SideWindow {
  readonly corners: readonly P2[]
}

/** Kính cửa bắt đầu sau trụ A chừng này; trụ B giữa cửa trước và cửa sổ sau; mép sau cách vách trước lòng thùng. */
const A_PILLAR = 0.1
const B_PILLAR = 0.09
const REAR_GAP = 0.1
/** Cabin dài hơn chừng này thì có cửa sổ thứ hai sau cửa trước. */
const DOOR_LENGTH = 1.05

/** Cửa kính bên theo (x, y), ngược chiều kim đồng hồ; mép trước nghiêng theo kính gió. */
export function sideWindows(surface: VanSurface): readonly SideWindow[] {
  const { profile, shoulderY } = surface
  const bottom = profile.cowl + 0.04
  const top = Math.min(shoulderY - 0.02, profile.glassTop - 0.03)
  if (top - bottom < 0.12) return []
  const edge = (y: number) => surface.nose(y, 1)[0] + A_PILLAR
  const back = -REAR_GAP
  const front: P2[] = [[edge(bottom), bottom], [edge(top), top]]
  if (back - front[0]![0] > DOOR_LENGTH + 0.6) {
    const split = front[0]![0] + DOOR_LENGTH
    return [
      { corners: [front[0]!, [split, bottom], [split, top], front[1]!] },
      { corners: [[split + B_PILLAR, bottom], [back, bottom], [back, top], [split + B_PILLAR, top]] },
    ]
  }
  if (back - front[1]![0] < 0.15) return []
  return [{ corners: [front[0]!, [back, bottom], [back, top], front[1]!] }]
}

/** Đèn pha theo (σ·W/2, y): góc ngoài vuốt lên, ngược chiều kim đồng hồ (bên z lớn). */
export function headlamp(surface: VanSurface): readonly P2[] {
  const { profile, shape, width } = surface
  const top = profile.hoodEdge - 0.015
  const tall = Math.min(0.2, Math.max(0.1, (profile.hoodEdge - profile.bumperTop) * 0.62))
  const [inner, outer] = LAMP_SPAN[shape.style]
  const half = width / 2
  return [[inner * half, top - tall * 0.8], [outer * half, top - tall], [outer * half, top + 0.02], [inner * half, top - 0.02]]
}

const LAMP_SPAN: Record<VanShape['style'], readonly [number, number]> = {
  VAN_MINI_FLAT: [0.58, 0.95],
  VAN_MINI_HOOD: [0.56, 0.96],
  VAN_MID: [0.54, 0.97],
  VAN_LARGE: [0.52, 0.97],
}

const grown = (corners: readonly P2[], by: number): P2[] => {
  const cx = corners.reduce((s, [x]) => s + x, 0) / corners.length
  const cy = corners.reduce((s, [, y]) => s + y, 0) / corners.length
  return corners.map(([x, y]) => [x + Math.sign(x - cx) * by, y + Math.sign(y - cy) * by])
}

export function vanGlass(surface: VanSurface, m: SceneMaterials, detail: boolean): BufferGeometry {
  const { profile, width } = surface
  const half = width / 2
  const step = detail ? 0.06 : 0.22
  // Lưới thô lệch khỏi mặt cong nhiều hơn nên nhô xa hơn
  const lift = detail ? 1 : 3
  const onFront = (by: number) => ([q, y]: P2) => surface.frontPoint(y, q / half, by * lift)
  const onSide = (side: Side, by: number) => ([x, y]: P2) => surface.sidePoint(x, y, side, by * lift)
  const parts: BufferGeometry[] = []
  const add = (part: BufferGeometry, color: string) => parts.push(tintGeometry(part, color))

  const [low, high] = [profile.cowl + 0.035, profile.glassTop - 0.005]
  const screen: P2[] = [[-0.86 * half, low], [0.86 * half, low], [0.82 * half, high], [-0.82 * half, high]]
  const round = Math.min(0.1, (high - low) * 0.2)
  if (detail) add(patchOf(roundedOutline(grown(screen, 0.028), round), step, onFront(0.004)), m.outline)
  add(patchOf(roundedOutline(screen, round, detail ? 5 : 2), step, onFront(0.008)), m.windshield)

  for (const { corners } of sideWindows(surface)) {
    for (const side of [-1, 1] as const) {
      if (detail) add(patchOf(roundedOutline(grown(corners, 0.018), 0.07), step, onSide(side, 0.004), side < 0), m.outline)
      add(patchOf(roundedOutline(corners, 0.06, detail ? 5 : 2), step, onSide(side, 0.008), side < 0), m.windshield)
    }
  }

  const lamp = headlamp(surface)
  for (const side of [-1, 1] as const) {
    const place = (by: number) => ([q, y]: P2) => surface.frontPoint(y, (side * q) / half, by * lift)
    if (detail) add(patchOf(roundedOutline(grown(lamp, 0.014), 0.05), 0.04, place(0.004), side < 0), m.outline)
    add(patchOf(roundedOutline(lamp, 0.045, detail ? 5 : 2), detail ? 0.04 : 0.2, place(0.008), side < 0), m.light)
  }
  return mergedFlat(parts)
}
