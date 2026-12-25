import { CylinderGeometry, SphereGeometry, type BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { sideWindows } from './van-glass'
import { gridOf, patchOf, ribbonOf, roundedOutline, steps } from './van-mesh'
import { archSweep, lowerRows, noseColumns } from './van-skin'
import type { P2 } from './van-shape'
import type { Side, VanSurface } from './van-surface'

/**
 * Chi tiết dán trên thân van: mũi (ga-lăng, hốc gió, đèn sương mù, nẹp đen chân cản, gạt mưa) và hai hông (viền vòm bánh, nẹp sàn, khe cửa,
 * cửa lùa kèm ray, tay nắm, gương). Mọi miếng lấy điểm từ `VanSurface` nên bám mặt cong và nằm ngoài lòng thùng.
 */

/** Cửa lùa: ray sau cửa ở tỷ lệ này của chiều cao lòng thùng. */
const SLIDING_RAIL_RATIO = 0.58
const SEAM = 0.009
const ARCH_LIP = 0.03
/** Nẹp sàn và nẹp cản bắt đầu ở đây tính từ mép vòm: chồng lên viền vòm nên không hở sơn. */
const LIP_REACH = ARCH_LIP - 0.008
/** Nẹp chân cản nhô khỏi sơn chừng này. */
const CHIN_LIFT = 0.008

type Add = (part: BufferGeometry, color: string) => void
const adder = (parts: BufferGeometry[]): Add => (part, color) => parts.push(tintGeometry(part, color))
const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

/** Cản đen và ga-lăng: phần nhận ra "mặt" xe, có ở cả hai bản. */
export function addFace(parts: BufferGeometry[], surface: VanSurface, m: SceneMaterials, detail: boolean) {
  const add = adder(parts)
  const { profile, shape, width } = surface
  const half = width / 2
  const step = detail ? 0.06 : 0.25
  const lift = detail ? 1 : 3
  const on = (by: number) => ([q, y]: P2) => surface.frontPoint(y, q / half, by * lift)
  const rounded = (corners: P2[], radius: number) => roundedOutline(corners, radius, detail ? 5 : 2)
  const { sillY } = shape
  const bumper = profile.bumperTop - sillY
  // Nẹp đen dưới chân cản, ôm hết hai góc rồi vòng ra hông tới vòm bánh trước; cùng hàng cột với vỏ sơn để không bị vỏ chọc xuyên
  const chin = Math.min(0.1, bumper * 0.28)
  const chinRows = [...lowerRows(surface, detail).filter((y) => y < sillY + chin - 1e-3), sillY + chin]
  add(gridOf(noseColumns(detail), chinRows, (sigma, y) => surface.frontPoint(y, sigma, CHIN_LIFT)), m.chassis)
  const firstArch = shape.axles[0]! - shape.archRadius - LIP_REACH
  for (const side of [-1, 1] as const) {
    add(gridOf(steps(0, 1, 4), chinRows, (u, y) => {
      const from = surface.nose(y, side)[0]
      return surface.sidePoint(from + (firstArch - from) * u, y, side, CHIN_LIFT)
    }, side < 0), m.chassis)
  }
  // Hốc gió giữa cản
  const intake0 = sillY + chin + bumper * 0.1, intake1 = sillY + chin + bumper * 0.42
  if (intake1 - intake0 > 0.03) add(patchOf(rounded(rect(-0.5 * half, intake0, 0.5 * half, intake1), 0.03), step, on(0.005)), m.chassis)
  // Ga-lăng giữa hai đèn
  const grille0 = profile.bumperTop + 0.012, grille1 = profile.hoodEdge - 0.02
  const wide = shape.style === 'VAN_LARGE' ? 0.47 : 0.5
  if (grille1 - grille0 > 0.04) {
    add(patchOf(rounded([[-wide * half * 0.92, grille0], [wide * half * 0.92, grille0], [wide * half, grille1], [-wide * half, grille1]], 0.035), step, on(0.005)), m.chassis)
  }
  if (!detail) return
  const bars = Math.max(1, Math.min(3, Math.floor((grille1 - grille0) / 0.07)))
  for (let i = 1; i <= bars; i++) {
    const y = grille0 + ((grille1 - grille0) * i) / (bars + 1)
    add(ribbonOf([[-wide * half * 0.9, y], [wide * half * 0.9, y]], 0.016, step, on(0.011)), i === bars ? m.light : m.metal)
  }
  // Biểu tượng không chữ: một đĩa kim loại giữa ga-lăng
  const badge = Math.min(0.05, (grille1 - grille0) * 0.3)
  add(patchOf(Array.from({ length: 20 }, (_, i): P2 => [badge * 1.25 * Math.cos((i * Math.PI) / 10), (grille0 + grille1) / 2 + badge * Math.sin((i * Math.PI) / 10)]),
    0.05, on(0.016)), m.metal)
  for (const side of [-1, 1] as const) {
    const fog = (intake0 + intake1) / 2
    const radius = Math.min(0.045, (intake1 - intake0) * 0.4)
    const disc = (r: number) => Array.from({ length: 16 }, (_, i): P2 => [side * 0.72 * half + r * Math.cos((i * Math.PI) / 8), fog + r * Math.sin((i * Math.PI) / 8)])
    add(patchOf(disc(radius * 1.35), 0.05, on(0.005)), m.chassis)
    add(patchOf(disc(radius), 0.05, on(0.01)), m.light)
  }
  // Nẹp đen chân kính và hai gạt mưa
  add(ribbonOf([[-0.78 * half, profile.cowl + 0.012], [0.78 * half, profile.cowl + 0.012]], 0.034, step, on(0.007)), m.chassis)
  const reach = Math.min(0.5 * half, (profile.glassTop - profile.cowl) * 0.8)
  for (const at of [-0.62, 0.02]) {
    add(ribbonOf([[at * half, profile.cowl + 0.03], [at * half + reach, profile.cowl + 0.075]], 0.016, 0.05, on(0.02)), m.outline)
  }
}

/** Nẹp sàn hai hông và viền vòm bánh: có ở cả hai bản. */
export function addSills(parts: BufferGeometry[], surface: VanSurface, length: number, m: SceneMaterials, detail: boolean) {
  const add = adder(parts)
  const { shape } = surface
  const { sillY, wheelY, archRadius: R } = shape
  const step = detail ? 0.1 : 0.5
  const tall = Math.min(0.07, -sillY * 0.25)
  const arches = shape.axles.filter((x) => x + R < length)
  for (const side of [-1, 1] as const) {
    const on = (by: number) => ([x, y]: P2) => surface.sidePoint(x, y, side, by)
    const flip = side < 0
    const gap = R + LIP_REACH
    arches.forEach((axle, i) => {
      const to = i + 1 < arches.length ? arches[i + 1]! - gap : length - 0.06
      if (to - axle - gap > 0.1) add(ribbonOf([[axle + gap, sillY + tall / 2], [to, sillY + tall / 2]], tall, step, on(0.006), flip), m.chassis)
      const arc = archSweep({ ...shape, sillY: Math.max(sillY, wheelY) }, detail ? 26 : 8)
      const radius = R + ARCH_LIP / 2 - 0.004
      const path = [[axle - radius, sillY], ...arc.map((a): P2 => [axle + radius * Math.cos(a), wheelY + radius * Math.sin(a)]), [axle + radius, sillY]] as P2[]
      add(ribbonOf(path, ARCH_LIP, detail ? 0.08 : 0.3, on(0.007), flip), m.chassis)
    })
  }
}

/** Khe cửa trước vòng quanh kính và tránh vòm bánh; cửa lùa, ray, tay nắm, gương. */
export function addSides(parts: BufferGeometry[], surface: VanSurface, length: number, m: SceneMaterials) {
  const add = adder(parts)
  const { shape, shoulderY } = surface
  const { sillY, wheelY, archRadius: R } = shape
  const windows = sideWindows(surface)
  const floorLine = sillY + Math.min(0.09, -sillY * 0.35)
  const reach = R + ARCH_LIP + 0.025
  const above = (x: number) => Math.max(floorLine, ...shape.axles.map((axle) =>
    Math.abs(x - axle) < reach ? wheelY + Math.sqrt(reach * reach - (x - axle) ** 2) : floorLine))
  // Điểm dày dần ở hai đầu cung, nơi khe dựng đứng theo vòm
  const bottomEdge = (from: number, to: number): P2[] => [from, to, ...shape.axles.flatMap((axle) =>
    steps(Math.PI, 0, 24).map((a) => axle + reach * Math.cos(a)))]
    .filter((x) => x >= from && x <= to).sort((a, b) => a - b).map((x) => [x, above(x)])
  for (const side of [-1, 1] as const) {
    const on = (by: number) => ([x, y]: P2) => surface.sidePoint(x, y, side, by)
    const flip = side < 0
    const seam = (path: readonly P2[], closed: boolean) => add(ribbonOf(path, SEAM, 0.06, on(0.003), flip, closed), m.outline)
    const handle = (x: number, y: number) => add(patchOf(roundedOutline(rect(x - 0.09, y - 0.018, x + 0.09, y + 0.018), 0.016), 0.06, on(0.014), flip), m.chassis)

    const pane = windows[0]
    if (pane) {
      const [a, b, c, d] = pane.corners as [P2, P2, P2, P2]
      const back = Math.min(b[0] + 0.045, -0.03)
      const top = Math.min(c[1] + 0.03, shoulderY)
      const foot = a[0] - 0.05
      seam([...bottomEdge(foot, back), [back, top], [d[0] - 0.05, top], [a[0] - 0.05, a[1]]], true)
      handle(back - 0.16, a[1] - 0.09)
      // Gương: vỏ bầu thon trên tay ngắn ở chân trụ A
      const [x, y, z] = surface.sidePoint(a[0] + 0.05, a[1] + 0.12, side, 0.13)
      const root = surface.sidePoint(a[0] + 0.07, a[1] + 0.03, side, 0.02)
      const size = shape.style === 'VAN_LARGE' || shape.style === 'VAN_MID' ? 1.15 : 0.85
      const shellGeometry = new SphereGeometry(1, 14, 10).scale(0.045 * size, 0.125 * size, 0.08 * size)
      add(shellGeometry.translate(x, y, z), m.chassis)
      const span = Math.abs(z - root[2])
      add(new CylinderGeometry(0.014, 0.018, span, 8).rotateX(Math.PI / 2).translate(root[0], root[1] + 0.02, (z + root[2]) / 2), m.chassis)
    }
    const slides = side < 0 || shape.style === 'VAN_MINI_FLAT' || shape.style === 'VAN_MINI_HOOD'
    if (slides) addSlidingDoor(add, surface, length, side, m, { seam, handle, bottomEdge })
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
