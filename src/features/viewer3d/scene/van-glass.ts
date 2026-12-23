import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { frameOf, insetOutline, mergedFlat, patchOf, ribbonOf, roundedOutline } from './van-mesh'
import { screenArea, sideWindows } from './van-openings'
import type { P2 } from './van-shape'
import type { Side, VanSurface } from './van-surface'

/**
 * Kính của van: kính gió ôm mũi và cửa sổ hai hông. Bản đủ là kính trong đặt lên ô trống của vỏ sơn, viền đen che mép ô; bản gọn là tấm đặc dán
 * trên vỏ kín.
 */

/** Viền đen trùm ra ngoài mép ô và lấn vào trong ô; kính nằm dưới viền thêm một chút. */
const FRAME_OUT = 0.014
const FRAME_IN = 0.03
const PANE_IN = 0.022

interface Opening { corners: readonly P2[]; radius: number; side: Side | 0 }

function openings(surface: VanSurface): Opening[] {
  const { low, high, sigma } = screenArea(surface)
  const half = surface.width / 2
  const screen: P2[] = [[-sigma(low) * half, low], [sigma(low) * half, low], [sigma(high) * half, high], [-sigma(high) * half, high]]
  return [
    { corners: screen, radius: Math.min(0.1, (high - low) * 0.2), side: 0 },
    ...sideWindows(surface).flatMap(({ corners }) => ([-1, 1] as const).map((side) => ({ corners, radius: 0.07, side }))),
  ]
}

const placer = (surface: VanSurface, side: Side | 0, by: number) => ([u, y]: P2) =>
  side === 0 ? surface.frontPoint(y, u / (surface.width / 2), by) : surface.sidePoint(u, y, side, by)

export function vanGlass(surface: VanSurface, m: SceneMaterials, detail: boolean): BufferGeometry {
  return mergedFlat(openings(surface).map(({ corners, radius, side }) => {
    const outline = roundedOutline(detail ? insetOutline(corners, PANE_IN) : corners, radius, detail ? 4 : 2)
    // Lưới thô của bản gọn lệch khỏi mặt cong nhiều hơn nên nhô xa hơn
    return tintGeometry(patchOf(outline, detail ? 0.14 : 0.24, placer(surface, side, detail ? 0.004 : 0.024), side < 0), m.windshield)
  }))
}

/** Viền đen quanh mọi ô kính và cần gạt nước, gộp vào chi tiết của xe. */
export function addGlassFrames(parts: BufferGeometry[], surface: VanSurface, m: SceneMaterials) {
  for (const { corners, radius, side } of openings(surface)) {
    // Góc ngoài bo ít hơn góc trong, để viền còn che được góc vuông của ô trống
    const ring = (by: number, round: number) => roundedOutline(insetOutline(corners, by), round, 4)
    parts.push(tintGeometry(frameOf(ring(-FRAME_OUT, radius * 0.4), ring(FRAME_IN, radius), 0.1, placer(surface, side, 0.006), side < 0), m.outline))
  }
  const { low } = screenArea(surface)
  const half = surface.width / 2
  for (const from of [-0.62, 0.04]) {
    parts.push(tintGeometry(ribbonOf([[from * half, low + 0.015], [(from + 0.5) * half, low + 0.1]], 0.016, 0.12, placer(surface, 0, 0.014)), m.wheel))
  }
}
