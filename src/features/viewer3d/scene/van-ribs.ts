import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import { rect } from './van-face'
import { PILLAR, PILLAR_B } from './van-ghost'
import { VAN_LOOKS } from './van-looks'
import { gridOf, mergedFlat, patchOf, roundedOutline, steps } from './van-mesh'
import type { P2 } from './van-shape'
import type { P3, Side, VanSurface } from './van-surface'

/**
 * Khung nổi của thân van quanh khoang hàng: dầm mép nóc, dải chân thân, gân dập, khung cửa lùa kèm ray, xà nóc. Mọi dải bám mặt
 * ngoài của thân nên không lọt vào lòng thùng, và hẹp để hàng vẫn đọc được giữa chúng — thân xe thấy rõ mà không che kiện.
 */

const SILL_TOP = 0.09
const RIB = { tall: 0.046, raise: 0.012 } as const
const POST = 0.028
const SEAM = 0.007
/** Ray cửa lùa ở tỷ lệ này của chiều cao lòng thùng. */
const RAIL_LEVEL = 0.52
/** Dầm mép nóc: từ dưới vai chừng này tới phần này của cung vai. */
const CANT = { below: 0.02, arc: 0.3 } as const

export interface SlidingDoor { readonly from: number; readonly to: number; readonly rail: number }

/** Cửa lùa theo kiểu van, thu lại khi khoang ngắn; `null` khi khoang không đủ chỗ. */
export function slidingDoorOf(surface: VanSurface, length: number): SlidingDoor | null {
  const { width, rail } = VAN_LOOKS[surface.shape.style].sliding
  const from = PILLAR_B + 0.012, end = length - PILLAR - 0.03
  const wide = Math.min(width, (end - from) * 0.66)
  return wide < 0.4 ? null : { from, to: from + wide, rail: Math.min(rail, end - from - wide) }
}

export function vanRibs(surface: VanSurface, length: number, m: SceneMaterials, detail: boolean): BufferGeometry {
  const parts: BufferGeometry[] = []
  const add = (part: BufferGeometry, color: string) => parts.push(tintGeometry(part, color))
  const { shape, height, shoulderY } = surface
  const look = VAN_LOOKS[shape.style]
  const rear = length - PILLAR
  const rise = detail ? 4 : 2
  /** Miếng nổi hình gối trên một hông: vành ngoài sát thân, phần giữa nổi lên. */
  const raised = (side: Side, [x0, x1]: P2, [y0, y1]: P2, raise: number, color: string = m.vanPaint, rows = 1, columns = 1) => {
    const edge = Math.min(raise, (x1 - x0) / 3, (y1 - y0) / 3)
    const xs = [x0, ...steps(x0 + edge, x1 - edge, columns), x1], ys = [y0, ...steps(y0 + edge, y1 - edge, rows), y1]
    const by = (x: number, y: number) => (x === x0 || x === x1 || y === y0 || y === y1 ? 0.0005 : raise)
    add(gridOf(xs, ys, (x, y) => surface.sidePoint(x, y, side, by(x, y)), side < 0), color)
  }
  const flat = (side: Side, [x0, x1]: P2, [y0, y1]: P2, by: number, color: string, rows = 1) =>
    add(gridOf([x0, x1], steps(y0, y1, rows), (x, y) => surface.sidePoint(x, y, side, by), side < 0), color)

  const cantY = shoulderY - CANT.below
  const cant = [-CANT.below, ...steps(0, CANT.arc, detail ? 3 : 1)]
  const door = slidingDoorOf(surface, length)
  const belts = look.ribs.belt.map((share) => share * height)
  for (const side of [1, -1] as const) {
    const own = side < 0 || look.sliding.both ? door : null
    flat(side, [PILLAR_B, rear], [0, SILL_TOP], 0.003, m.vanPaint)
    // Dầm mép nóc bám cung vai
    add(gridOf([PILLAR_B, rear], cant, (x, t) => shoulderPoint(surface, side, x, t, 0.004), side < 0), m.vanPaint)
    if (look.cladding) raised(side, [detail ? shape.axles[0]! + shape.archRadius + 0.06 : 0, rear], [0.012, 0.012 + look.cladding * 1.4], 0.014, m.trim, 1, detail ? 6 : 1)
    if (look.gutter) raised(side, [surface.nose(shoulderY, 1)[0] + 0.12, length - 0.01], [shoulderY + 0.004, shoulderY + 0.03], 0.016, m.trim, 1, detail ? 5 : 2)

    const spans: readonly P2[] = own ? [[own.from + POST, own.to - POST], [own.to + 0.012, rear]] : [[PILLAR_B, rear]]
    for (const y of belts) for (const span of spans) if (span[1] - span[0] > 0.12) raised(side, span, [y - RIB.tall / 2, y + RIB.tall / 2], RIB.raise)
    for (const x of uprights(look.ribs.upright, length, door, !!own)) raised(side, [x - 0.02, x + 0.02], [SILL_TOP, cantY], RIB.raise * 0.8, m.vanPaint, rise)
    if (own) addSlidingDoor(own, side)
  }
  if (detail) for (const x of steps(PILLAR_B, rear, Math.max(3, Math.round(length / 0.7))).slice(1, -1)) add(roofBow(surface, x), m.vanPaint)
  return mergedFlat(parts)

  function addSlidingDoor({ from, to, rail }: SlidingDoor, side: Side) {
    const top = cantY - 0.012
    raised(side, [from, from + POST], [SILL_TOP + 0.01, top], 0.008, m.vanPaint, rise)
    raised(side, [to - POST, to], [SILL_TOP + 0.01, top], 0.008, m.vanPaint, rise)
    raised(side, [from, to], [SILL_TOP + 0.01, SILL_TOP + 0.01 + POST], 0.008)
    raised(side, [from, to], [top - POST, top], 0.008)
    const y = height * RAIL_LEVEL
    if (rail > 0.15 && !belts.some((belt) => Math.abs(belt - y) < RIB.tall)) raised(side, [to + 0.012, to + rail], [y - RIB.tall / 2, y + RIB.tall / 2], RIB.raise)
    if (!detail) return
    // Khe quanh cửa, ray phía sau và tay nắm
    for (const x of [from - SEAM - 0.002, to + 0.002]) flat(side, [x, x + SEAM], [0, top + 0.006], 0.0065, m.outline, rise)
    if (rail > 0.15) flat(side, [to + 0.03, to + rail - 0.02], [y - 0.008, y + 0.008], RIB.raise + 0.002, m.outline)
    const grip = belts[belts.length - 1]!
    add(patchOf(roundedOutline(rect(from + POST + 0.02, grip - 0.016, from + POST + 0.18, grip + 0.016), 0.014, 2), 0.2,
      ([x, h]) => surface.sidePoint(x, h, side, RIB.raise + 0.008), side < 0), m.chassis)
  }
}

/** Gân đứng: chia đều cả hông; bên có cửa lùa chỉ giữ gân phía sau cửa. Kiểu không có gân đứng vẫn có trụ C ở hông không cửa lùa. */
function uprights(count: number, length: number, door: SlidingDoor | null, onDoorSide: boolean): number[] {
  const all = count ? steps(PILLAR_B, length - PILLAR, count + 1).slice(1, -1) : door ? [door.to] : []
  return onDoorSide ? (count ? all.filter((x) => x > door!.to + 0.12) : []) : all
}

/** Một điểm trên cung vai: `t` 0 ở vai, 1 ở nóc; số âm là mét dưới vai. */
function shoulderPoint(surface: VanSurface, side: Side, x: number, t: number, by: number): P3 {
  const { shape, shoulderY } = surface
  const y = t < 0 ? shoulderY + t : shoulderY + (shape.roofY - shoulderY) * Math.sin((t * Math.PI) / 2)
  return surface.sidePoint(x, y, side, by)
}

/** Xà nóc: dải nổi vắt ngang từ dầm mép này sang dầm mép kia. */
function roofBow(surface: VanSurface, x: number): BufferGeometry {
  const { width, shape } = surface
  const arc = steps(CANT.arc * 0.9, 0.92, 3)
  const top = Math.abs(shoulderPoint(surface, 1, x, 0.92, 0)[2] - width / 2)
  const over = (raise: number): readonly (readonly [number, number])[] => [
    ...arc.map((t) => yz(shoulderPoint(surface, -1, x, t, raise))),
    ...[-0.5, 0, 0.5].map((s) => [shape.roofY + raise, width / 2 + s * top] as const),
    ...[...arc].reverse().map((t) => yz(shoulderPoint(surface, 1, x, t, raise))),
  ]
  const rows = [over(0.0005), over(0.009), over(0.009), over(0.0005)]
  const at = [-0.017, -0.009, 0.009, 0.017]
  return gridOf(rows[0]!.map((_, i) => i), [0, 1, 2, 3], (i, k) => [x + at[k]!, rows[k]![i]![0], rows[k]![i]![1]])
}

const yz = ([, y, z]: P3) => [y, z] as const
