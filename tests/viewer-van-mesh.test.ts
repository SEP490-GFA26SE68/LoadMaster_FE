import { describe, expect, it } from 'vitest'
import type { BufferGeometry } from 'three'
import { bandOf, gridOf, patchOf, ribbonOf, roundedOutline, smoothUnion, steps } from '@/features/viewer3d/scene/van-mesh'

/** Dấu diện tích của từng tam giác trên mặt phẳng (x, y). */
function windings(geometry: BufferGeometry) {
  const p = geometry.getAttribute('position'), index = geometry.index!
  return Array.from({ length: index.count / 3 }, (_, t) => {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(t * 3 + k)) as [number, number, number]
    return (p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) - (p.getY(b) - p.getY(a)) * (p.getX(c) - p.getX(a))
  })
}
const flat = ([x, y]: readonly [number, number]): [number, number, number] => [x, y, 0]
const outline = roundedOutline([[0, 0], [2, 0], [2, 1], [0, 1]], 0.2)

describe('van mesh pieces turn one way over their whole surface', () => {
  it.each([4, 0.5, 0.1])('patch at step %d', (step) => {
    for (const area of windings(patchOf(outline, step, flat))) expect(area).toBeGreaterThan(0)
    for (const area of windings(patchOf(outline, step, flat, true))) expect(area).toBeLessThan(0)
  })

  it('ribbon, open and closed', () => {
    for (const area of windings(ribbonOf([[0, 0], [2, 0.3]], 0.1, 0.2, flat))) expect(area).toBeGreaterThan(0)
    for (const area of windings(ribbonOf(outline, 0.05, 0.2, flat, true, true))) expect(area).toBeLessThan(0)
  })

  it('grid', () => {
    for (const area of windings(gridOf(steps(0, 1, 3), steps(0, 1, 3), (u, v) => [u, v, 0]))) expect(area).toBeGreaterThan(0)
  })
})

describe('smoothUnion', () => {
  it('drops the collapsed triangles of a grid that closes to a point', () => {
    // Hàng cuối (v = 1) co về một điểm: mỗi ô của hàng đó còn đúng một tam giác thật
    const cone = smoothUnion([gridOf(steps(0, 1, 4), steps(0, 1, 2), (u, v) => [0.5 + (u - 0.5) * (1 - v), v, 0])])
    expect(cone.index!.count / 3).toBe(4 * 2 + 4)
    for (const area of windings(cone)) expect(area).toBeGreaterThan(0)
  })
})

describe('bandOf', () => {
  /** Cạnh mà hai tam giác dùng chung, viết "đỉnh nhỏ-đỉnh lớn". */
  const sharedEdges = (geometry: BufferGeometry) => {
    const index = geometry.index!, count = new Map<string, number>()
    for (let t = 0; t < index.count; t += 3) {
      const corners = [0, 1, 2].map((k) => index.getX(t + k))
      corners.forEach((a, k) => {
        const key = [a, corners[(k + 1) % 3]!].sort((p, q) => p - q).join('-')
        count.set(key, (count.get(key) ?? 0) + 1)
      })
    }
    return [...count].filter(([, times]) => times === 2).map(([key]) => key).sort()
  }

  // Chia mọi ô theo cùng một đường chéo thì ở góc bo một bên viền võng xuống dưới vỏ sơn, bên kia thì không
  it('splits each cell along its shorter diagonal, whichever way the cell leans, and keeps one winding', () => {
    const outer = [flat([0, 1]), flat([1, 1]), flat([3, 1])], inner = [flat([0.5, 0]), flat([1.5, 0]), flat([2, 0])]
    for (const flip of [false, true]) {
      const band = bandOf(outer, inner, flip)
      expect(sharedEdges(band)).toEqual(['1-3', '1-4', '1-5'])
      expect(windings(band).every((area) => (flip ? area > 0 : area < 0))).toBe(true)
    }
  })
})
