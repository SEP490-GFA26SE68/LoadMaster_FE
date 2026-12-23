import { Vector3, type Triangle } from 'three'
import type { CabSurface } from '@/features/viewer3d/scene/cab-surface'
import { sample } from './vehicle-fixtures'

/** Bốn cabin theo hạng xe, đều chở thùng kín. */
export const BOX_CABS = [
  sample('light', 'TRUCK_BOX', 430, 190, 190, 1900),
  sample('medium', 'TRUCK_BOX', 600, 220, 210, 6000),
  sample('heavy', 'TRUCK_BOX', 760, 235, 235, 9000),
  sample('tandem', 'TRUCK_BOX', 960, 240, 250, 15000),
] as const

export type Point = [number, number, number]
export const facts = (triangle: Triangle) => ({
  points: [triangle.a, triangle.b, triangle.c].map((v) => v.toArray() as Point),
  normal: triangle.getNormal(new Vector3()).toArray() as Point,
  area: triangle.getArea(),
})

/** Hướng ra ngoài của mặt cabin tại chỗ gần `x, z` nhất, và điểm đó nhô khỏi vỏ bao nhiêu: dò dọc chu vi ở đúng cao độ. */
export function outwardAt(surface: CabSurface, [x, y, z]: Point) {
  const [, , back] = surface.marks
  const level = Math.min(Math.max(y, surface.bottomY), surface.shoulderY)
  let best = Infinity, s = 0
  for (let i = -120; i <= 120; i += 1) {
    const at = (i / 120) * back, [px, , pz] = surface.at(at, level)
    const gap = Math.hypot(px - x, pz - z)
    if (gap < best) { best = gap; s = at }
  }
  const from = surface.at(s, level), to = surface.at(s, level, 0.1)
  const way = [to[0] - from[0], to[1] - from[1], to[2] - from[2]].map((value) => value / 0.1) as Point
  return { way, s, gap: (x - from[0]) * way[0] + (z - from[2]) * way[2] }
}
