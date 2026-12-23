import type { BufferGeometry } from 'three'
import { cabOpenings } from './cab-openings'
import { columnsOf, onCab, type CabPen } from './cab-pen'
import type { CabSurface } from './cab-surface'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { frameOf, insetOutline, mergedFlat, patchOf, roundedOutline } from './van-mesh'
import type { P2 } from './van-shape'

/**
 * Kính cabin xe tải: kính gió ôm nửa góc bo và hai kính cửa, cùng cách làm với van (`van-glass.ts`): bản đủ là kính trong đặt lên ô trống
 * của vỏ sơn, viền cao su che mép ô; bản gọn là tấm đặc dán trên vỏ kín.
 */

/** Viền trùm ra ngoài mép ô và lấn vào trong ô; kính nằm dưới viền thêm một chút. */
const FRAME_OUT = 0.014
const FRAME_IN = 0.03
const PANE_IN = 0.022

const panes = (surface: CabSurface) => {
  const { screen, doors } = cabOpenings(surface)
  return [screen, ...doors]
}

/** Kính trong mang màu bốn thành phần như vỏ mờ của thùng xe, để hai thứ dùng chung một chương trình đổ bóng. */
export function cabGlass(surface: CabSurface, m: SceneMaterials, detail: boolean): BufferGeometry {
  return mergedFlat(panes(surface).map(({ corners, radius }, index) => {
    const outline = roundedOutline(detail ? insetOutline(corners, PANE_IN) : corners, radius, detail ? 4 : 2)
    // Kính gió ôm góc bo nên lưới mịn hơn; kính cửa nằm trên hông phẳng
    const step = index === 0 ? 0.26 : 0.6
    return tintGeometry(patchOf(outline, step, onCab(surface, detail ? 0.004 : 0.02)), m.windshield, detail ? 1 : undefined)
  }))
}

/**
 * Chia hai viền cùng số đỉnh ở những cột mặt cabin gãy, để viền cao su ôm góc bo cùng nhịp với vỏ: đi thẳng qua góc bo thì dây cung
 * chìm dưới vỏ và viền bị khuyết. Viền trong lấy cùng tỉ lệ trên cạnh tương ứng.
 */
function splitAt(columns: readonly number[], outer: readonly P2[], inner: readonly P2[]): readonly [P2[], P2[]] {
  const along = (ring: readonly P2[], i: number, t: number): P2 => {
    const [s0, y0] = ring[i]!, [s1, y1] = ring[(i + 1) % ring.length]!
    return [s0 + (s1 - s0) * t, y0 + (y1 - y0) * t]
  }
  const cuts = outer.map(([s0], i) => {
    const [s1] = outer[(i + 1) % outer.length]!
    return [0, ...columns.map((s) => (s - s0) / (s1 - s0)).filter((t) => t > 0.02 && t < 0.98).sort((a, b) => a - b)]
  })
  const split = (ring: readonly P2[]) => cuts.flatMap((ts, i) => ts.map((t) => along(ring, i, t)))
  return [split(outer), split(inner)]
}

/** Viền cao su quanh ba ô kính và hai cần gạt nước. */
export function addGlazing({ detail, surface, add, line }: CabPen, m: SceneMaterials) {
  if (!detail) return
  for (const { corners, radius } of panes(surface)) {
    // Góc ngoài bo ít hơn góc trong, để viền còn che được góc vuông của ô trống
    const ring = (by: number, round: number) => roundedOutline(insetOutline(corners, by), round, 4)
    const across = corners.map(([s]) => s)
    const columns = columnsOf(surface, Math.min(...across) - FRAME_OUT, Math.max(...across) + FRAME_OUT, true)
    add(frameOf(...splitAt(columns, ring(-FRAME_OUT, radius * 0.4), ring(FRAME_IN, radius)), 0.6, onCab(surface, 0.006)), m.outline)
  }
  const [, [half, low]] = cabOpenings(surface).screen.corners
  for (const from of [-0.7, 0.06]) line([[from * half, low + 0.012], [(from + 0.52) * half, low + 0.1]], 0.018, 0.014, m.wheel)
}
