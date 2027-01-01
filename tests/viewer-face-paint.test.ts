import { describe, expect, test } from 'vitest'
import { outside, QuadWriter, type Face, type Rect, type Rgb } from '@/features/viewer3d/scene/container-structure'
import { paintArea, type Paint } from '@/features/viewer3d/scene/face-paint'

const WALL: Face = { origin: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], normal: [0, 0, 1] }
const BASE: Rgb = [0.1, 0.1, 0.1], RED: Rgb = [1, 0, 0], BLUE: Rgb = [0, 0, 1]
const size = (r: Rect) => (r.u1 - r.u0) * (r.v1 - r.v0)

/** Đọc lại các ô đã viết: sáu đỉnh liền nhau là một ô trên mặt u = x, v = y. */
function quadsOf(out: QuadWriter) {
  return Array.from({ length: out.positions.length / 18 }, (_, i) => {
    const at = out.positions.slice(i * 18, i * 18 + 18)
    const us = [0, 1, 2, 3, 4, 5].map((k) => at[k * 3]!), vs = [0, 1, 2, 3, 4, 5].map((k) => at[k * 3 + 1]!)
    return { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs), color: out.colors.slice(i * 18, i * 18 + 3) }
  })
}
const covering = (quads: ReturnType<typeof quadsOf>, u: number, v: number) =>
  quads.filter((q) => u > q.u0 && u < q.u1 && v > q.v0 && v < q.v1)

describe('painting rectangles onto one face', () => {
  const area: Rect = { u0: 0, u1: 4, v0: 0.5, v1: 2 }
  const paints: Paint[] = [
    { u0: 0, u1: 4, v0: 0.5, v1: 1, color: RED },
    { u0: 1, u1: 1.5, v0: 0, v1: 3, color: BLUE },
    // Chỉ chạm mép trên của ô vẽ: nằm ngoài hẳn
    { u0: 2, u1: 3, v0: 2, v1: 2.4, color: RED },
  ]

  test('covers the area exactly once and stays inside it', () => {
    const out = new QuadWriter()
    paintArea(out, WALL, area, BASE, paints)
    const quads = quadsOf(out)
    expect(quads.reduce((sum, q) => sum + size(q), 0)).toBeCloseTo(size(area), 9)
    for (let u = 0.05; u < 4; u += 0.1) for (let v = 0.55; v < 2; v += 0.1) expect(covering(quads, u, v)).toHaveLength(1)
    for (const q of quads) {
      expect(q.v0).toBeGreaterThanOrEqual(area.v0)
      expect(q.v1).toBeLessThanOrEqual(area.v1)
    }
  })

  test('the last paint wins and the rest keeps the base colour', () => {
    const out = new QuadWriter()
    paintArea(out, WALL, area, BASE, paints)
    const quads = quadsOf(out)
    const colorAt = (u: number, v: number) => covering(quads, u, v)[0]?.color
    expect(colorAt(0.5, 0.75)).toStrictEqual([...RED])
    expect(colorAt(1.25, 0.75)).toStrictEqual([...BLUE])
    expect(colorAt(1.25, 1.75)).toStrictEqual([...BLUE])
    expect(colorAt(2.5, 1.75)).toStrictEqual([...BASE])
  })

  test('neighbours of one colour are written as one quad', () => {
    const out = new QuadWriter()
    paintArea(out, WALL, area, BASE, [])
    expect(quadsOf(out)).toHaveLength(1)
    const stripes = new QuadWriter()
    // Một vạch dọc trên hai hàng màu: 3 ô nền-vạch-nền × 2 hàng gộp còn 5 (vạch là một ô suốt chiều cao)
    paintArea(stripes, WALL, area, BASE, paints.slice(0, 2))
    expect(quadsOf(stripes)).toHaveLength(5)
  })
})

describe('leaving a hole in a wall cell', () => {
  const cell: Rect = { u0: 1, u1: 3, v0: 0, v1: 2 }

  test.each<[string, Rect, number]>([
    ['inside the cell', { u0: 1.5, u1: 2, v0: 0.5, v1: 1 }, 4 - 0.25],
    ['across the left edge', { u0: 0, u1: 2, v0: 0.5, v1: 1 }, 4 - 0.5],
    ['over the whole cell', { u0: 0, u1: 4, v0: -1, v1: 3 }, 0],
    ['beside the cell', { u0: 3, u1: 4, v0: 0, v1: 2 }, 4],
  ])('a hole %s leaves the rest of the cell, without overlaps', (_name, hole, left) => {
    const rest = outside(cell, hole)
    expect(rest.reduce((sum, r) => sum + size(r), 0)).toBeCloseTo(left, 9)
    for (let u = 1.05; u < 3; u += 0.1) for (let v = 0.05; v < 2; v += 0.1) {
      const inHole = u > hole.u0 && u < hole.u1 && v > hole.v0 && v < hole.v1
      expect(rest.filter((r) => u > r.u0 && u < r.u1 && v > r.v0 && v < r.v1)).toHaveLength(inHole ? 0 : 1)
    }
  })

  test('no hole keeps the cell as it is', () => {
    expect(outside(cell, null)).toStrictEqual([cell])
  })
})
