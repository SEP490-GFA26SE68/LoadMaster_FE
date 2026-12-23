import { Ray, Vector3, type BufferGeometry, type Triangle } from 'three'
import type { CabSurface } from '@/features/viewer3d/scene/cab-surface'
import { eachTriangle, sample } from './vehicle-fixtures'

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

/** Điểm rải đều trong một tam giác, lùi khỏi cạnh một chút: đủ dày để thấy cả vệt hở hẹp quanh góc bo. */
const spread = (points: readonly Point[], n = 8) => Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 - i }, (_, j) => {
  const u = (i + 0.02) / (n + 0.06), v = (j + 0.02) / (n + 0.06)
  return [0, 1, 2].map((axis) => points[0]![axis]! * u + points[1]![axis]! * v + points[2]![axis]! * (1 - u - v)) as Point
})).flat()

/**
 * Những chỗ của `parts` mà nhìn thẳng vào mặt cabin lại thấy `behind` lấn ra trước. Ở góc bo, hai lớp chia cột khác nhau là dây cung của
 * lớp sau lòi qua lớp trước. Mép của tấm (thành quanh đèn) không xét; `seen` là số điểm đã dò.
 */
export function pokedThrough(parts: readonly BufferGeometry[], behind: readonly BufferGeometry[], surface: CabSurface) {
  const covers: [Vector3, Vector3, Vector3][] = []
  const { x: nose } = new Vector3(...surface.at(0, surface.bottomY))
  for (const part of behind) eachTriangle(part, ({ a, b, c }) => { if (Math.abs(a.x - nose) < 1.5) covers.push([a.clone(), b.clone(), c.clone()]) })
  const hidden: string[] = []
  let seen = 0
  for (const part of parts) {
    eachTriangle(part, (triangle) => {
      const { points, normal } = facts(triangle)
      const centre = [0, 1, 2].map((axis) => (points[0]![axis]! + points[1]![axis]! + points[2]![axis]!) / 3) as Point
      const { way } = outwardAt(surface, centre)
      if (normal[0] * way[0] + normal[1] * way[1] + normal[2] * way[2] < 0.6) return
      for (const near of spread(points)) {
        seen += 1
        const ray = new Ray(new Vector3(...near), new Vector3(...way).normalize()), hit = new Vector3()
        if (covers.some(([a, b, c]) => ray.intersectTriangle(a, b, c, false, hit) !== null && hit.distanceTo(ray.origin) < 0.2)) hidden.push(near.map((value) => value.toFixed(3)).join(' '))
      }
    })
  }
  return { hidden, seen }
}
