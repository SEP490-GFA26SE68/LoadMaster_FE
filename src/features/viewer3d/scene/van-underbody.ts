import { BoxGeometry, CylinderGeometry, type BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import type { TruckLayout } from './truck-layout'
import type { P2 } from './van-shape'
import { WELL_DEPTH } from './van-skin'
import type { P3, VanSurface } from './van-surface'

/**
 * Gầm của van (không khung sườn chữ C của xe tải): tấm sàn, hai dầm phụ, máy dưới mũi, trục, vi sai, các-đăng, bình nhiên liệu, ống xả.
 * Mọi khối dưới sàn (y < 0), nằm trong chân thân và ngoài hốc bánh.
 */
const SKIRT = 0.04

export function adders(parts: BufferGeometry[]) {
  const block = (min: P3, max: P3, color: string) => {
    if (max[0] - min[0] <= 1e-4 || max[1] - min[1] <= 1e-4 || max[2] - min[2] <= 1e-4) return
    parts.push(tintGeometry(new BoxGeometry(max[0] - min[0], max[1] - min[1], max[2] - min[2])
      .translate((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2), color))
  }
  const rod = (radius: number, axis: 'x' | 'z', span: readonly [number, number], at: P2, color: string) => {
    const geometry = new CylinderGeometry(radius, radius, span[1] - span[0], 10)
    const mid = (span[0] + span[1]) / 2
    if (axis === 'x') parts.push(tintGeometry(geometry.rotateZ(Math.PI / 2).translate(mid, at[0], at[1]), color))
    else parts.push(tintGeometry(geometry.rotateX(Math.PI / 2).translate(at[0], at[1], mid), color))
  }
  return { block, rod }
}

/** Tấm sàn gầm: hết bề ngang sau góc mũi, hẹp lại dưới mũi để không lòi khỏi mặt cong. */
export function addFloorPan(parts: BufferGeometry[], surface: VanSurface, length: number, m: SceneMaterials) {
  const { block } = adders(parts)
  const { shape, width } = surface
  const start = surface.frontX(0) + surface.cornerDepth(0) + 0.04
  block([start, -0.06, -shape.wall + SKIRT], [length - 0.03, -0.02, width + shape.wall - SKIRT], m.chassis)
  block([shape.front + 0.15, -0.06, width * 0.18], [start, -0.02, width * 0.82], m.chassis)
}

export function addUnderbody(parts: BufferGeometry[], surface: VanSurface, layout: TruckLayout, length: number, m: SceneMaterials) {
  const { block, rod } = adders(parts)
  const { shape: van, width } = surface
  const { wheelY, wheelRadius: r, axles, front, wall: w } = van
  const mid = width / 2, [railA, railB] = layout.frame.railZ
  for (const z of [railA, railB]) block([axles[0]! - 0.35, -0.14, z - 0.03], [length - 0.1, -0.06, z + 0.03], m.chassis)
  // Nửa bề ngang còn trống giữa hai vách hốc bánh
  const clear = Math.min(...axles.map((x) => surface.halfWidth(x, wheelY))) - WELL_DEPTH - 0.02
  const engine = Math.min(0.9, (van.back - front) * 0.45)
  const bay = Math.min(0.3, clear)
  block([front + 0.3, wheelY - r * 0.2, mid - bay], [front + 0.3 + engine, -0.06, mid + bay], m.chassis)
  for (const [i, x] of axles.entries()) {
    rod(r * 0.12, 'z', van.wheelZ, [x, wheelY], m.metal)
    if (i > 0) block([x - r * 0.28, wheelY - r * 0.28, mid - r * 0.3], [x + r * 0.28, wheelY + r * 0.28, mid + r * 0.3], m.chassis)
  }
  const last = axles.at(-1)!
  if (last - r * 0.3 > layout.gearboxX + 0.1) rod(0.035, 'x', [layout.gearboxX, last - r * 0.3], [wheelY + 0.04, mid], m.metal)
  // Bình nhiên liệu và bầu giảm thanh nằm giữa hai hốc bánh
  const between: P2 = [axles[0]! + van.archRadius + 0.06, (axles[1] ?? length) - van.archRadius - 0.06]
  const tankFrom = Math.max(length * 0.2, between[0]), tankTo = Math.min(tankFrom + 0.6, between[1])
  const tank0 = -w + SKIRT + 0.05, tank1 = railA - 0.06, tankBottom = Math.max(wheelY - r * 0.3, -0.3)
  if (tankTo - tankFrom > 0.25 && tank1 - tank0 > 0.15 && -0.06 - tankBottom > 0.08) block([tankFrom, tankBottom, tank0], [tankTo, -0.06, tank1], m.metal)
  const [ex, ey, outZ] = layout.exhaust
  const ez = Math.min(outZ, mid + clear - 0.03)
  rod(0.03, 'x', [van.back + 0.3, ex], [ey, ez], m.metal)
  const muffler = Math.min(length * 0.5 + 0.22, between[1])
  if (muffler - 0.44 > between[0]) block([muffler - 0.44, ey - 0.06, ez - 0.08], [muffler, ey + 0.06, ez + 0.08], m.metal)
}
