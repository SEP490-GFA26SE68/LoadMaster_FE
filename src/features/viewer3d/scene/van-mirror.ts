import { CylinderGeometry, SphereGeometry } from 'three'
import type { SceneMaterials } from './materials'
import type { Add } from './van-face'
import { rect } from './van-face'
import { sideWindows } from './van-openings'
import { VAN_LOOKS } from './van-looks'
import { patchOf, roundedOutline } from './van-mesh'
import type { P2 } from './van-shape'
import type { P3, Side, VanSurface } from './van-surface'

/** Gương không vươn quá chừng này trước vách trước, để khung nhìn của camera không phải lùi ra vì một chiếc gương. */
const REACH = 1.2
/** Khe giữa hông xe và vỏ gương. */
const ARM = 0.05
/** Độ vuông của vỏ gương: 1 là bầu tròn, nhỏ dần là hộp bo góc. */
const SQUARENESS = 0.62

export interface MirrorSpot {
  readonly center: P3
  /** Cao × rộng × sâu (m) */
  readonly size: readonly [number, number, number]
}

/** Tâm vỏ gương ở chân trụ A của mỗi bên. */
export function mirrorSpot(surface: VanSurface, side: Side): MirrorSpot {
  const { size } = VAN_LOOKS[surface.shape.style].mirror
  const [tall, wide, deep] = size
  const sill = surface.profile.cowl + 0.04
  const foot = sideWindows(surface)[0]?.corners[0] ?? [surface.nose(sill, side)[0] + 0.1, sill]
  const x = Math.max(foot[0] + 0.05, deep / 2 - REACH)
  const y = foot[1] + 0.03 + tall / 2
  return { center: surface.sidePoint(x, y, side, ARM + wide / 2), size }
}

/** Vỏ gương: mặt cầu bóp vuông, pháp tuyến tính theo đúng mặt đó nên vẫn mượt. */
function shellOf([tall, wide, deep]: MirrorSpot['size']) {
  const geometry = new SphereGeometry(1, 12, 6)
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal')
  const half = [deep / 2, tall / 2, wide / 2] as const
  for (let i = 0; i < position.count; i++) {
    const at = [position.getX(i), position.getY(i), position.getZ(i)]
    const [x, y, z] = at.map((v, k) => Math.sign(v) * Math.abs(v) ** SQUARENESS * half[k]!)
    const [nx, ny, nz] = at.map((v, k) => (Math.sign(v) * Math.abs(v) ** (2 - SQUARENESS)) / half[k]!)
    const long = Math.hypot(nx!, ny!, nz!) || 1
    position.setXYZ(i, x!, y!, z!)
    normal.setXYZ(i, nx! / long, ny! / long, nz! / long)
  }
  return geometry
}

/** Gương trên tay ngắn: vỏ sẫm, mặt gương quay ra sau; van lớn có gương lớn và gương cầu nhỏ dưới nó. */
export function addMirror(add: Add, surface: VanSurface, side: Side, m: SceneMaterials) {
  const { center: [x, y, z], size } = mirrorSpot(surface, side)
  const [tall, wide, deep] = size
  const { panes } = VAN_LOOKS[surface.shape.style].mirror
  add(shellOf(size).translate(x, y, z), m.chassis)
  const plate = (low: number, high: number) => add(patchOf(roundedOutline(rect(-wide * 0.4, low * tall, wide * 0.4, high * tall), 0.02, 2), 0.3,
    ([u, v]: P2) => [x + deep / 2 + 0.003, y + v, z - u]), m.metal)
  if (panes === 2) { plate(-0.12, 0.42); plate(-0.42, -0.16) } else plate(-0.38, 0.38)
  const root = surface.sidePoint(x, y - tall * 0.32, side, -0.01)[2]
  add(new CylinderGeometry(0.014, 0.018, Math.abs(z - root), 6, 1, true).rotateX(Math.PI / 2).translate(x, y - tall * 0.32, (z + root) / 2), m.chassis)
}
