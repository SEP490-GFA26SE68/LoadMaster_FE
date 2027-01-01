import { BoxGeometry } from 'three'
import type { CabLook } from './cab-looks'
import { SIDES, type CabPen } from './cab-pen'
import type { CabSurface } from './cab-surface'
import type { SceneMaterials } from './materials'
import { bandOf, insetOutline, patchOf, roundedOutline } from './van-mesh'
import type { P2 } from './van-shape'
import type { P3, Side } from './van-surface'

/**
 * Gương cabin xe tải (thuần): một gương (nhẹ) · gương lớn và gương góc rộng trên một tay (trung) · hai gương lớn trên khung ống (nặng)
 * · thêm gương nhìn đầu xe (ba trục). Vỏ sẫm quay ra trước, mặt gương quay ra sau.
 */
export interface MirrorHead {
  readonly at: P3
  readonly width: number
  readonly height: number
  /** Gương nhìn đầu xe, treo trước kính gió */
  readonly front?: true
}

/** Rộng, cao, và cao độ tâm trên chân kính của từng gương; `gap` là khe giữa hông cửa và mép trong. */
const RIGS: Record<CabLook['mirror'], { readonly gap: number; readonly plates: readonly (readonly [number, number, number])[] }> = {
  single: { gap: 0.075, plates: [[0.17, 0.32, 0.3]] },
  pair: { gap: 0.09, plates: [[0.19, 0.34, 0.42], [0.19, 0.16, 0.13]] },
  frame: { gap: 0.1, plates: [[0.22, 0.42, 0.46], [0.22, 0.22, 0.09]] },
  'frame-front': { gap: 0.1, plates: [[0.22, 0.42, 0.48], [0.22, 0.22, 0.11]] },
}
const DEPTH = 0.07
/** Gương đứng ngay trước trụ A, cách mũi xe chừng này. */
const FROM_FRONT = 0.14

export function mirrorHeads(surface: CabSurface, side: Side): MirrorHead[] {
  const { look: { mirror }, frontX, beltY, shoulderY, mid, half, marks: [front, corner] } = surface
  const { gap, plates } = RIGS[mirror]
  const heads = plates.map(([width, height, rise]): MirrorHead =>
    ({ at: [frontX + FROM_FRONT, beltY + rise, mid + side * (half + gap + width / 2)], width, height }))
  if (mirror !== 'frame-front') return heads
  return [...heads, { at: surface.at(side * (front + corner) / 2, shoulderY - 0.02, 0.2), width: 0.26, height: 0.16, front: true }]
}

export function addMirrors(pen: CabPen, m: SceneMaterials) {
  const { surface, detail, tube } = pen
  for (const side of SIDES) {
    const heads = mirrorHeads(surface, side)
    for (const head of heads) addPlate(pen, head, m)
    if (!detail) continue
    const [{ at: [x, , z], width }] = heads as [MirrorHead]
    const pillar = (y: number): P3 => surface.at(side * surface.marks[1], y, -0.01)
    if (surface.look.mirror === 'single') {
      const y = heads[0]!.at[1] - 0.06
      tube(pillar(y - 0.06), [x, y, z - side * width / 2], 0.012, m.chassis)
      continue
    }
    // Hai tay ngang từ trụ A và ống đứng mang các gương
    const doors = heads.filter(({ front }) => !front)
    const low = Math.min(...doors.map(({ at, height }) => at[1] - height / 2)) - 0.03
    const high = Math.max(...doors.map(({ at, height }) => at[1] + height / 2)) + 0.03
    const pole = surface.look.mirror === 'pair' ? z - side * (width / 2 + 0.015) : z
    for (const y of [low, high]) tube(pillar(y), [x, y, pole], 0.014, m.metal)
    tube([x, low, pole], [x, high, pole], 0.014, m.metal)
    const ahead = heads.find(({ front }) => front)
    if (ahead) tube(surface.at(side * surface.marks[0], surface.shoulderY + 0.02, -0.01), [ahead.at[0], ahead.at[1] + 0.05, ahead.at[2]], 0.012, m.metal)
  }
}

function addPlate({ add, detail }: CabPen, { at: [x, y, z], width, height }: MirrorHead, m: SceneMaterials) {
  if (!detail) return add(new BoxGeometry(DEPTH, height, width).translate(x, y, z), m.chassis)
  const outline = roundedOutline([[-width / 2, -height / 2], [width / 2, -height / 2], [width / 2, height / 2], [-width / 2, height / 2]], 0.045, 3)
  /** Mặt nhìn về trước (`turn` 1) hay ra sau (−1), cách tâm `by` theo chiều dài xe. */
  const face = (by: number, turn: 1 | -1) => ([u, v]: P2): P3 => [x + by, y + v, z + u * turn]
  add(patchOf(outline, 1, face(-DEPTH / 2, 1)), m.chassis)
  add(patchOf(outline, 1, face(DEPTH / 2, -1)), m.chassis)
  add(patchOf(insetOutline(outline, 0.014), 1, face(DEPTH / 2 + 0.003, -1)), m.metal)
  const loop = [...outline, outline[0]!]
  add(bandOf(loop.map(face(DEPTH / 2, 1)), loop.map(face(-DEPTH / 2, 1))), m.chassis)
}
