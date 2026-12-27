import { describe, expect, test } from 'vitest'
import { ATLAS_CELL, GRAIN_PERIOD, grainValue } from '@/features/viewer3d/scene/cargo-atlas'
import { CARGO_MARKS } from '@/features/viewer3d/scene/cargo-marks'
import { MARK_BOX, MARK_SHAPES } from '@/features/viewer3d/scene/cargo-mark-shapes'

const GRAINS = ['paper', 'wood', 'foam', 'fabric', 'film'] as const
const values = (cell: number) => Array.from({ length: GRAIN_PERIOD ** 2 }, (_, at) => grainValue(cell, at % GRAIN_PERIOD, Math.floor(at / GRAIN_PERIOD)))

describe('grain of the materials', () => {
  test.each(GRAINS)('%s repeats without a seam', (name) => {
    const cell = ATLAS_CELL[name]
    for (const at of [0, 1, 37, 63, GRAIN_PERIOD - 1]) {
      expect(grainValue(cell, at + GRAIN_PERIOD, 5)).toBe(grainValue(cell, at, 5))
      expect(grainValue(cell, 5, at - GRAIN_PERIOD)).toBe(grainValue(cell, 5, at))
    }
  })

  test.each(GRAINS)('%s is neutral on average and visible', (name) => {
    const all = values(ATLAS_CELL[name])
    const mean = all.reduce((sum, value) => sum + value, 0) / all.length
    const spread = Math.sqrt(all.reduce((sum, value) => sum + (value - mean) ** 2, 0) / all.length)
    expect(mean).toBeGreaterThan(118)
    expect(mean).toBeLessThan(138)
    expect(spread).toBeGreaterThan(14)
  })

  test('the five grains are different', () => {
    expect(new Set(GRAINS.map((name) => values(ATLAS_CELL[name]).slice(0, 400).join())).size).toBe(GRAINS.length)
  })
})

describe('shapes of the marks', () => {
  test('every mark has a shape that stays inside its cell', () => {
    for (const mark of CARGO_MARKS) {
      expect(MARK_SHAPES[mark].length, mark).toBeGreaterThan(0)
      for (const { d, width = 0 } of MARK_SHAPES[mark]) {
        const points = [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].flatMap(([, x, y]) => [Number(x), Number(y)])
        expect(points.length, d).toBeGreaterThan(0)
        for (const value of points) {
          expect(value - width / 2, d).toBeGreaterThanOrEqual(0)
          expect(value + width / 2, d).toBeLessThanOrEqual(MARK_BOX)
        }
      }
    }
  })

  test('no mark carries a letter or a number to read', () => {
    expect(JSON.stringify(MARK_SHAPES)).not.toMatch(/text/i)
  })
})
