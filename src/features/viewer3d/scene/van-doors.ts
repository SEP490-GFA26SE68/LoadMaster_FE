import { BoxGeometry, CylinderGeometry, type BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { gridOf, mergedFlat, patchOf, ribbonOf, roundedOutline, steps } from './van-mesh'
import type { P2 } from './van-shape'
import type { P3 } from './van-surface'

/**
 * Cửa sau của van (thuần): cửa hất một tấm và cánh mở ngang. Hình cục bộ: x = 0 là mặt phẳng cửa, +x hướng ra sau khi đóng — mọi đỉnh
 * x ≥ 0 nên đóng lại không lấn vào lòng thùng. Tấm cửa phồng nhẹ, nửa trên là kính.
 */
const THICK = 0.03
const RIM = 0.05
const BULGE = 0.035
const HINGE = 0.018

type Span = readonly [number, number]

const rect = (z0: number, y0: number, z1: number, y1: number): P2[] => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]]

/** Điểm trên mặt ngoài phồng của tấm [z0, z1] × [y0, y1], nhô thêm `lift`. */
const faceOf = ([z0, z1]: Span, [y0, y1]: Span) => (z: number, y: number, lift = 0): P3 => {
  const u = (2 * z - z0 - z1) / (z1 - z0), v = (2 * y - y0 - y1) / (y1 - y0)
  return [THICK + BULGE * (1 - Math.abs(u) ** 6) * (1 - v * v) + lift, y, z]
}

/** Mặt ngoài sơn và kính viền đen — phần chung của cửa hất và cánh. */
function panel(z: Span, y: Span, glass: { z: Span; y: Span }, m: SceneMaterials, detail: boolean) {
  const at = faceOf(z, y)
  const on = (lift: number) => ([pz, py]: P2) => at(pz, py, lift)
  const step = detail ? 0.09 : 0.4
  const outline = roundedOutline(rect(glass.z[0], glass.y[0], glass.z[1], glass.y[1]), 0.06, detail ? 5 : 2)
  const parts: BufferGeometry[] = [
    tintGeometry(gridOf(steps(...z, detail ? 12 : 3), steps(...y, detail ? 12 : 3), (pz, py) => at(pz, py), true), m.vanPaint),
    tintGeometry(patchOf(outline, step, on(detail ? 0.003 : 0.012), true), m.windshield),
  ]
  if (detail) parts.push(tintGeometry(ribbonOf(outline, 0.022, step, on(0.004), true, true), m.outline))
  const bar = (from: P3, to: P3) => parts.push(tintGeometry(new BoxGeometry(to[0] - from[0], to[1] - from[1], to[2] - from[2])
    .translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2), m.vanPaint))
  return { parts, at, on, step, bar, outline }
}

/**
 * Cửa hất, gốc ở bản lề (y = 0 là mép trên): mặt ngoài là **mặt đơn** hướng ra — khi mở nó ngửa lên trời, nhìn từ sau thấp hơn cửa thì
 * tấm biến mất, chỉ còn khung viền, không che hàng. Thêm hốc biển số kèm tay nắm, gạt mưa, đèn phanh trên cao khi `detail`.
 */
export function vanLiftgate({ width, height, jamb }: { width: number; height: number; jamb: number }, m: SceneMaterials, detail: boolean): BufferGeometry {
  const z: Span = [jamb, jamb + width], y: Span = [-height, 0]
  const zc = jamb + width / 2
  const margin = Math.min(0.13, width * 0.1)
  const pane = { z: [z[0] + margin, z[1] - margin] as Span, y: [-height * 0.47, -height * 0.1] as Span }
  const { parts, at, on, step, bar } = panel(z, y, pane, m, detail)
  bar([0, -height, z[0]], [THICK, 0, z[0] + RIM])
  bar([0, -height, z[1] - RIM], [THICK, 0, z[1]])
  bar([0, -RIM, z[0] + RIM], [THICK, 0, z[1] - RIM])
  bar([0, -height, z[0] + RIM], [THICK, -height + RIM * 1.4, z[1] - RIM])
  if (!detail) return mergedFlat(parts)
  const reach = Math.min(0.34, width * 0.22), low = -height * 0.76, high = -height * 0.58
  parts.push(tintGeometry(patchOf(roundedOutline(rect(zc - reach, low, zc + reach, high), 0.03), step, on(0.003), true), m.chassis))
  parts.push(tintGeometry(new BoxGeometry(0.03, 0.035, reach * 1.4).translate(at(zc, high)[0] + 0.012, high - 0.02, zc), m.metal))
  parts.push(tintGeometry(ribbonOf([[z[0] + 0.09, -height * 0.53], [z[1] - 0.09, -height * 0.53]], 0.012, step, on(0.003), true), m.outline))
  parts.push(tintGeometry(ribbonOf([[zc, pane.y[0] + 0.02], [zc + Math.min(0.36, width * 0.26), pane.y[0] + 0.07]], 0.014, 0.06, on(0.014), true), m.outline))
  parts.push(tintGeometry(patchOf(roundedOutline(rect(zc - 0.14, -height * 0.06, zc + 0.14, -height * 0.035), 0.01), 0.1, on(0.006), true), m.tailLight))
  return mergedFlat(parts)
}

/**
 * Cánh mở ngang, gốc ở bản lề (z = 0, y = 0 ở sàn), dài nửa ô cửa về phía `side`: khối kín hai mặt — mở ra thấy mặt trong.
 */
export function vanSwingLeaf({ width, height }: { width: number; height: number }, side: 1 | -1, m: SceneMaterials, detail: boolean): BufferGeometry {
  const half = width / 2
  const z: Span = side > 0 ? [0, half] : [-half, 0], y: Span = [0, height]
  const margin = Math.min(0.1, half * 0.14), thin = RIM / 2
  const pane = { z: [z[0] + margin, z[1] - margin] as Span, y: [height * 0.54, height * 0.93] as Span }
  const { parts, at, on, step, bar, outline } = panel(z, y, pane, m, detail)
  bar([0, 0, z[0]], [THICK, height, z[0] + thin])
  bar([0, 0, z[1] - thin], [THICK, height, z[1]])
  bar([0, 0, z[0] + thin], [THICK, thin, z[1] - thin])
  bar([0, height - thin, z[0] + thin], [THICK, height, z[1] - thin])
  // Mặt trong phẳng hướng vào khoang (−x), sau khung viền; kính nhìn từ trong nằm ngay trước nó
  parts.push(tintGeometry(gridOf([z[0] + thin, z[1] - thin], [thin, height - thin], (pz, py) => [0.006, py, pz]), m.vanPaint))
  parts.push(tintGeometry(patchOf(outline, 1, ([pz, py]) => [0.003, py, pz]), m.windshield))
  if (!detail) return mergedFlat(parts)
  parts.push(tintGeometry(ribbonOf([[z[0] + 0.07, height * 0.44], [z[1] - 0.07, height * 0.44]], 0.012, step, on(0.003), true), m.outline))
  for (const k of [0.12, 0.48, 0.86]) {
    parts.push(tintGeometry(new CylinderGeometry(HINGE, HINGE, 0.11, 10).translate(THICK + HINGE, height * k, side * 0.025), m.chassis))
  }
  // Tay nắm ở cánh bên trái của xe (+z), sát mép giữa hai cánh
  if (side > 0) {
    const grip = half - 0.09
    parts.push(tintGeometry(new BoxGeometry(0.035, 0.18, 0.045).translate(at(grip, height * 0.42)[0] + 0.015, height * 0.42, grip), m.chassis))
  }
  return mergedFlat(parts)
}
