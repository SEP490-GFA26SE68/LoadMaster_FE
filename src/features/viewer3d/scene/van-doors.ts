import { BoxGeometry, CylinderGeometry, type BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import type { VanRearLook } from './van-looks'
import { gridOf, mergedFlat, patchOf, ribbonOf, roundedOutline, steps } from './van-mesh'
import type { P2 } from './van-shape'
import type { P3 } from './van-surface'

/**
 * Cửa sau của van (thuần): cửa hất một tấm và cánh mở ngang. Hình cục bộ: x = 0 là mặt phẳng cửa, +x hướng ra sau khi đóng — mọi đỉnh
 * x ≥ 0 nên đóng lại không lấn vào lòng thùng. Tấm cửa phồng nhẹ, nửa trên là kính; cỡ kính, hốc biển số, tay nắm và gờ hướng gió theo
 * kiểu van (`VAN_LOOKS[…].rear`).
 */
const THICK = 0.03
const RIM = 0.05
const BULGE = 0.035
const HINGE = 0.018
/** Cột lưới của mặt cửa theo bề rộng: dày ở hai mép, nơi tấm cửa cong. */
const FACE_COLUMNS = [0, 0.03, 0.08, 0.18, 0.5, 0.82, 0.92, 0.97, 1] as const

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
  const step = detail ? 0.17 : 0.4
  const outline = roundedOutline(rect(glass.z[0], glass.y[0], glass.z[1], glass.y[1]), 0.06, detail ? 5 : 2)
  const parts: BufferGeometry[] = [
    tintGeometry(gridOf(detail ? FACE_COLUMNS.map((t) => z[0] + t * (z[1] - z[0])) : steps(...z, 3), steps(...y, detail ? 8 : 3), (pz, py) => at(pz, py), true), m.vanPaint),
    tintGeometry(patchOf(outline, step, on(detail ? 0.003 : 0.012), true), m.windshield),
  ]
  if (detail) parts.push(tintGeometry(ribbonOf(outline, 0.022, step, on(0.004), true, true), m.outline))
  const bar = (from: P3, to: P3) => parts.push(tintGeometry(new BoxGeometry(to[0] - from[0], to[1] - from[1], to[2] - from[2])
    .translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2), m.vanPaint))
  /** Miếng dán bo góc nổi `lift` khỏi mặt cửa. */
  const patch = (z0: number, y0: number, z1: number, y1: number, radius: number, lift: number, color: string) =>
    parts.push(tintGeometry(patchOf(roundedOutline(rect(Math.min(z0, z1), y0, Math.max(z0, z1), y1), radius, 3), step, on(lift), true), color))
  const block = (size: P3, z: number, y: number, lift: number, color: string) =>
    parts.push(tintGeometry(new BoxGeometry(...size).translate(at(z, y)[0] + lift, y, z), color))
  return { parts, at, on, step, bar, outline, patch, block }
}

/**
 * Cửa hất, gốc ở bản lề (y = 0 là mép trên): mặt ngoài là **mặt đơn** hướng ra — khi mở nó ngửa lên trời, nhìn từ sau thấp hơn cửa thì
 * tấm biến mất, chỉ còn khung viền, không che hàng. `detail` thêm hốc biển số, tay nắm, gạt mưa, đèn phanh trên cao.
 */
export function vanLiftgate({ width, height, jamb }: { width: number; height: number; jamb: number }, rear: VanRearLook, m: SceneMaterials,
  detail: boolean): BufferGeometry {
  const z: Span = [jamb, jamb + width], y: Span = [-height, 0]
  const zc = jamb + width / 2
  const side = Math.max(0.06, width * rear.glass.side)
  const pane = { z: [z[0] + side, z[1] - side] as Span, y: [-height * rear.glass.bottom, -height * rear.glass.top] as Span }
  const { parts, on, step, bar, patch, block } = panel(z, y, pane, m, detail)
  bar([0, -height, z[0]], [THICK, 0, z[0] + RIM])
  bar([0, -height, z[1] - RIM], [THICK, 0, z[1]])
  bar([0, -RIM, z[0] + RIM], [THICK, 0, z[1] - RIM])
  bar([0, -height, z[0] + RIM], [THICK, -height + RIM * 1.4, z[1] - RIM])
  if (rear.spoiler) bar([THICK, -0.034, z[0] + width * 0.05], [THICK + 0.075, -0.008, z[1] - width * 0.05])
  if (!detail) return mergedFlat(parts)

  const line = (path: readonly P2[], wide: number, lift: number) => parts.push(tintGeometry(ribbonOf(path, wide, step, on(lift), true), m.outline))
  const plateY = -height * rear.plate, half = Math.min(0.08, height * 0.07), reach = Math.min(0.3, width * 0.2)
  const above = plateY + half
  if (rear.handle === 'garnish') {
    // Ốp ngang gần hết bề rộng, hốc biển số và tay nắm nằm trong ốp
    patch(z[0] + width * 0.09, plateY - half * 1.25, z[1] - width * 0.09, above + 0.05, 0.05, 0.004, m.trim)
    patch(zc - reach, plateY - half, zc + reach, above, 0.02, 0.01, m.chassis)
    block([0.03, 0.03, reach * 1.1], zc, above + 0.02, 0.012, m.chassis)
  } else {
    patch(zc - reach, plateY - half, zc + reach, above, 0.03, 0.003, m.chassis)
    if (rear.handle === 'strip') patch(zc - width * 0.32, above + 0.012, zc + width * 0.32, above + 0.045, 0.014, 0.012, m.metal)
    else block([0.03, 0.03, 0.26], zc, above + 0.035, 0.012, m.chassis)
  }
  // Nếp gấp dưới kính, gạt mưa, đèn phanh trên cao
  const crease = pane.y[0] - 0.035
  line([[z[0] + 0.09, crease], [z[1] - 0.09, crease]], 0.012, 0.003)
  line([[zc, pane.y[0] + 0.02], [zc + Math.min(0.36, width * 0.26), pane.y[0] + 0.07]], 0.014, 0.014)
  if (rear.spoiler) block([0.008, 0.016, 0.3], zc, -0.021, 0.078 - (on(0)([zc, -0.021])[0] - THICK), m.tailLight)
  else patch(zc - 0.12, -height * 0.06, zc + 0.12, -height * 0.035, 0.01, 0.006, m.tailLight)
  return mergedFlat(parts)
}

/**
 * Cánh mở ngang, gốc ở bản lề (z = 0, y = 0 ở sàn), dài nửa ô cửa về phía `side`: khối kín hai mặt — mở ra thấy mặt trong. `detail`
 * thêm ba bản lề kèm tai bắt, nẹp nhựa sẫm chân cửa, và ở cánh trái (+z) tay nắm cùng hốc biển số.
 */
export function vanSwingLeaf({ width, height }: { width: number; height: number }, rear: VanRearLook, side: 1 | -1, m: SceneMaterials,
  detail: boolean): BufferGeometry {
  const half = width / 2
  const z: Span = side > 0 ? [0, half] : [-half, 0], y: Span = [0, height]
  const margin = Math.max(0.06, half * rear.glass.side), thin = RIM / 2
  const pane = { z: [z[0] + margin, z[1] - margin] as Span, y: [height * (1 - rear.glass.bottom), height * (1 - rear.glass.top)] as Span }
  const { parts, on, step, bar, outline, patch, block } = panel(z, y, pane, m, detail)
  bar([0, 0, z[0]], [THICK, height, z[0] + thin])
  bar([0, 0, z[1] - thin], [THICK, height, z[1]])
  bar([0, 0, z[0] + thin], [THICK, thin, z[1] - thin])
  bar([0, height - thin, z[0] + thin], [THICK, height, z[1] - thin])
  // Mặt trong phẳng hướng vào khoang (−x), sau khung viền; kính nhìn từ trong nằm ngay trước nó
  parts.push(tintGeometry(gridOf([z[0] + thin, z[1] - thin], [thin, height - thin], (pz, py) => [0.006, py, pz]), m.vanPaint))
  parts.push(tintGeometry(patchOf(outline, 1, ([pz, py]) => [0.003, py, pz]), m.windshield))
  patch(z[0] + 0.004, 0.012, z[1] - 0.004, 0.13, 0.012, 0.01, m.trim)
  if (!detail) return mergedFlat(parts)

  const crease = pane.y[0] - 0.04
  parts.push(tintGeometry(ribbonOf([[z[0] + 0.07, crease], [z[1] - 0.07, crease]], 0.012, step, on(0.003), true), m.outline))
  for (const k of [0.12, 0.48, 0.86]) {
    patch(side * 0.012, height * k - 0.024, side * Math.min(0.15, half * 0.2), height * k + 0.024, 0.014, 0.007, m.chassis)
    parts.push(tintGeometry(new CylinderGeometry(HINGE, HINGE, 0.11, 10).translate(THICK + HINGE, height * k, side * 0.025), m.chassis))
  }
  if (side > 0) {
    // Tay nắm ở cánh bên trái của xe (+z), sát mép giữa hai cánh; hốc biển số dưới kính
    const plateY = height * (1 - rear.plate), zc = half * 0.48, reach = Math.min(0.27, half * 0.34)
    block([0.035, 0.18, 0.045], half - 0.07, height * 0.44, 0.015, m.chassis)
    patch(zc - reach, plateY - 0.07, zc + reach, plateY + 0.07, 0.02, 0.003, m.chassis)
  }
  return mergedFlat(parts)
}
