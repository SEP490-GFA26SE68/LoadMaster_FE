import { BoxGeometry, CylinderGeometry } from 'three'
import { bumperArea } from './cab-bumper'
import { cabDoor } from './cab-openings'
import { onCab, onSide, SIDES, type CabPen } from './cab-pen'
import type { Range } from './cab-shape'
import type { CabSurface } from './cab-surface'
import type { SceneMaterials } from './materials'
import type { TruckLayout } from './truck-layout'
import { rect } from './van-face'
import { gridOf, ribbonOf, roundedOutline, steps } from './van-mesh'
import type { P3, Side } from './van-surface'

/**
 * Hai hông cabin xe tải (thuần): khe cửa, tay nắm, bậc lên xuống giữa cản và bánh trước, tay vịn, chắn bùn ôm bánh, ống xả đứng của xe
 * ba trục. Bậc và chắn bùn suy từ cỡ bánh và cao độ thật nên không bao giờ đè lên lốp.
 */
export interface CabStep {
  readonly x: Range
  readonly y: number
}

/** Khe giữa bậc và lốp; bậc thấp nhất cách mặt đất. */
const TYRE_GAP = 0.08
const FIRST_STEP = 0.42
/** Chắn bùn cách lốp, và bề dày mép ngoài. */
const GUARD = { gap: 0.045, lip: 0.03, depth: 0.32 } as const

const steerX = ({ axles }: Pick<TruckLayout, 'axles'>) => axles.find(({ kind }) => kind === 'steer')!.x

/** Từ bậc thấp lên bậc cao. */
export function cabSteps(surface: CabSurface, layout: Pick<TruckLayout, 'axles' | 'groundY' | 'wheelY' | 'wheelRadius'>): CabStep[] {
  const { look, bottomY } = surface
  const from = surface.at(bumperArea(surface, layout).reach, bottomY)[0] + 0.01
  const x: Range = [from, steerX(layout) - layout.wheelRadius - TYRE_GAP]
  const low = layout.groundY + FIRST_STEP
  return Array.from({ length: look.steps }, (_, i) => ({ x, y: low + ((bottomY - low) / look.steps) * i }))
}

export function addSides(pen: CabPen, layout: TruckLayout, m: SceneMaterials) {
  const { surface, detail, add, pad } = pen
  const { mid, half, bottomY, beltY, shoulderY } = surface
  const stairs = cabSteps(surface, layout), [{ x: [x0, x1], y: low }] = stairs as [CabStep]
  const [doorFront, doorBack] = cabDoor(surface)
  const box = (size: P3, at: P3) => new BoxGeometry(...size).translate(...at)
  for (const side of SIDES) {
    const edge = mid + side * half
    // Hốc bậc: lưng tối nối cản với vòm bánh, mặt bậc sáng nhô ra
    add(box([x1 - x0, bottomY - low + 0.05, 0.12], [(x0 + x1) / 2, (bottomY + low - 0.05) / 2, edge - side * 0.16]), m.chassis)
    addMudguard(pen, layout, side, m)
    if (!detail) continue
    for (const { y } of stairs) add(box([x1 - x0 - 0.02, 0.035, 0.19], [(x0 + x1) / 2, y, edge - side * 0.1]), m.metal)
    const seam = onSide(rect(doorFront, bottomY + 0.05, doorBack, shoulderY - 0.004), side)
    add(ribbonOf(seam, 0.012, 0.4, onCab(surface, 0.004), false, true), m.chassis)
    pad(onSide(roundedOutline(rect(doorBack - 0.3, beltY - 0.135, doorBack - 0.1, beltY - 0.08), 0.02, 2), side), 0.022, m.chassis)
    addHandrail(pen, side * (doorBack + 0.05), m)
  }
  if (layout.profile.stackExhaust && detail) addStack(pen, m)
}

/** Tay vịn đứng sau cửa: ngắn quanh chân kính, hay dài từ sàn cabin tới giữa kính. */
function addHandrail({ surface, tube }: CabPen, s: number, m: SceneMaterials) {
  const { look: { handrail }, bottomY, beltY } = surface
  if (handrail === 'none') return
  const [low, high] = handrail === 'long' ? [bottomY + 0.14, beltY + 0.45] : [beltY - 0.42, beltY + 0.08]
  tube(surface.at(s, low, 0.05), surface.at(s, high, 0.05), 0.014, m.metal)
  for (const y of [low + 0.012, high - 0.012]) tube(surface.at(s, y, -0.005), surface.at(s, y, 0.05), 0.012, m.metal)
}

/** Vòm chắn bùn ôm nửa trên bánh trước: mặt trên, mặt trong và mép ngoài. */
function addMudguard({ surface, detail, add }: CabPen, layout: TruckLayout, side: Side, m: SceneMaterials) {
  const { wheelY, wheelRadius } = layout, x = steerX(layout)
  const inner = wheelRadius + GUARD.gap, outer = inner + GUARD.lip
  const edge = surface.mid + side * (surface.half - 0.01)
  const arc = steps(-0.05, Math.PI + 0.05, detail ? 12 : 6)
  const at = (angle: number, radius: number, z: number): P3 => [x - Math.cos(angle) * radius, wheelY + Math.sin(angle) * radius, z]
  const across = (radius: number) => (angle: number, v: number) => at(angle, radius, edge - side * GUARD.depth * (1 - v))
  add(gridOf(arc, [0, 1], across(outer), side > 0), m.chassis)
  add(gridOf(arc, [0, 1], (angle, v) => at(angle, inner + (outer - inner) * v, edge), side < 0), m.chassis)
  if (detail) add(gridOf(arc, [0, 1], across(inner), side < 0), m.chassis)
}

/** Ống xả đứng sau lưng cabin bên lái: thân sáng, tấm chắn nhiệt sẫm, miệng vát ra ngoài. */
function addStack({ surface, add, tube }: CabPen, m: SceneMaterials) {
  const { backX, bottomY, beltY, topY, mid, half } = surface
  const [x, z] = [backX + 0.14, mid + half - 0.17]
  const pipe = (radius: number, low: number, high: number, color: string) =>
    add(new CylinderGeometry(radius, radius, high - low, 12, 1, true).translate(x, (low + high) / 2, z), color)
  pipe(0.055, bottomY, topY + 0.26, m.metal)
  pipe(0.08, bottomY + 0.45, beltY + 0.5, m.chassis)
  tube([x, topY + 0.24, z], [x, topY + 0.36, z + 0.09], 0.05, m.metal)
}
