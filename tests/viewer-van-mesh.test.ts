import { describe, expect, it } from 'vitest'
import type { BufferGeometry } from 'three'
import { gridOf, patchOf, ribbonOf, roundedOutline, steps } from '@/features/viewer3d/scene/van-mesh'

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
