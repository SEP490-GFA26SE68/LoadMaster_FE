import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { adder, rect, type Add } from './van-face'
import { sideWindows } from './van-glass'
import { VAN_LOOKS } from './van-looks'
import { patchOf, ribbonOf, roundedOutline, steps } from './van-mesh'
import { addMirror } from './van-mirror'
import type { P2 } from './van-shape'
import { archSweep } from './van-skin'
import type { Side, VanSurface } from './van-surface'

/**
 * Chi tiết dán hai hông van: viền vòm bánh, nẹp sàn, khe cửa cabin, cửa lùa kèm ray, tay nắm, gương, đèn cờ hông. Mọi miếng lấy điểm từ
 * `VanSurface` nên bám mặt cong và nằm ngoài lòng thùng.
 */

/** Cửa lùa: ray sau cửa ở tỷ lệ này của chiều cao lòng thùng. */
const SLIDING_RAIL_RATIO = 0.58
const SEAM = 0.009
const ARCH_LIP = 0.03
/** Nẹp sàn bắt đầu ở đây tính từ mép vòm: chồng lên viền vòm nên không hở sơn. */
const LIP_REACH = ARCH_LIP - 0.008

/** Nẹp sàn hai hông và viền vòm bánh: có ở cả hai bản. */
export function addSills(parts: BufferGeometry[], surface: VanSurface, length: number, m: SceneMaterials, detail: boolean) {
  const add = adder(parts)
  const { shape } = surface
  const { sillY, wheelY, archRadius: R } = shape
  const step = detail ? 0.25 : 0.6
  const tall = Math.min(shape.style === 'VAN_MINI_HOOD' ? 0.1 : 0.07, -sillY * 0.25)
  const arches = shape.axles.filter((x) => x + R < length)
  for (const side of [-1, 1] as const) {
    const on = (by: number) => ([x, y]: P2) => surface.sidePoint(x, y, side, by)
    const flip = side < 0
    const gap = R + LIP_REACH
    arches.forEach((axle, i) => {
      const from = axle + gap, to = i + 1 < arches.length ? arches[i + 1]! - gap : length - 0.06
      if (to - from > 0.1) add(ribbonOf([[from, sillY + tall / 2], [to, sillY + tall / 2]], tall, step, on(0.006), flip), m.chassis)
      const arc = archSweep({ ...shape, sillY: Math.max(sillY, wheelY) }, detail ? 18 : 6)
      const radius = R + ARCH_LIP / 2 - 0.004
      const path = [[axle - radius, sillY], ...arc.map((a): P2 => [axle + radius * Math.cos(a), wheelY + radius * Math.sin(a)]), [axle + radius, sillY]] as P2[]
      add(ribbonOf(path, ARCH_LIP, detail ? 0.14 : 0.4, on(0.007), flip), m.chassis)
    })
  }
}

/** Khe cửa trước vòng quanh kính và tránh vòm bánh; cửa lùa, ray, tay nắm, gương. */
export function addSides(parts: BufferGeometry[], surface: VanSurface, length: number, m: SceneMaterials) {
  const add = adder(parts)
  const { shape, shoulderY } = surface
  const { sillY, wheelY, archRadius: R } = shape
  const look = VAN_LOOKS[shape.style]
  const pane = sideWindows(surface)[0]
  const floorLine = sillY + Math.min(0.09, -sillY * 0.35)
  const reach = R + ARCH_LIP + 0.025
  const above = (x: number) => Math.max(floorLine, ...shape.axles.map((axle) =>
    Math.abs(x - axle) < reach ? wheelY + Math.sqrt(reach * reach - (x - axle) ** 2) : floorLine))
  // Điểm dày dần ở hai đầu cung, nơi khe dựng đứng theo vòm
  const bottomEdge = (from: number, to: number): P2[] => [from, to, ...shape.axles.flatMap((axle) =>
    steps(Math.PI, 0, 14).map((a) => axle + reach * Math.cos(a)))]
    .filter((x) => x >= from && x <= to).sort((a, b) => a - b).map((x) => [x, above(x)])
  for (const side of [-1, 1] as const) {
    const on = (by: number) => ([x, y]: P2) => surface.sidePoint(x, y, side, by)
    const flip = side < 0
    const seam = (path: readonly P2[], closed: boolean) => add(ribbonOf(path, SEAM, 0.11, on(0.003), flip, closed), m.outline)
    const handle = (x: number, y: number) =>
      add(patchOf(roundedOutline(rect(x - 0.085, y - 0.017, x + 0.085, y + 0.017), 0.015, 2), 0.2, on(0.014), flip), m.chassis)

    if (pane) {
      const [a, b, c, d] = pane.corners as [P2, P2, P2, P2]
      const back = Math.min(b[0] + 0.045, -0.03)
      const top = Math.min(c[1] + 0.03, shoulderY)
      seam([...bottomEdge(a[0] - 0.05, back), [back, top], [d[0] - 0.05, top], [a[0] - 0.05, a[1]]], true)
      handle(back - 0.16, a[1] - 0.09)
    }
    addMirror(add, surface, side, m)
    if (look.sideMarkers) {
      // Đèn cờ hông dọc chân thân, tránh vòm bánh
      for (const x of steps(0.25, length - 0.3, 3)) {
        if (above(x) > floorLine) continue
        add(patchOf(roundedOutline(rect(x - 0.05, floorLine + 0.05, x + 0.05, floorLine + 0.085), 0.012, 1), 0.2, on(0.01), flip), m.marker)
      }
    }
    if (side < 0 || look.sliding.both) addSlidingDoor(add, surface, length, side, m, { seam, handle, bottomEdge })
  }
}

function addSlidingDoor(add: Add, surface: VanSurface, length: number, side: Side, m: SceneMaterials, draw: {
  seam: (path: readonly P2[], closed: boolean) => void; handle: (x: number, y: number) => void; bottomEdge: (from: number, to: number) => P2[]
}) {
  const { height, shoulderY } = surface
  const from = 0.05, to = Math.max(0.45, length * 0.42), top = Math.min(shoulderY - 0.01, height * 0.96)
  if (to > length - 0.2) return
  draw.seam([...draw.bottomEdge(from, to), [to, top], [from, top]], true)
  draw.handle(from + 0.16, height * 0.42)
  const rail = height * SLIDING_RAIL_RATIO
  add(ribbonOf([[to + 0.01, rail], [length - 0.14, rail]], 0.022, 0.2, ([x, y]) => surface.sidePoint(x, y, side, 0.004), side < 0), m.outline)
}
