import { describe, expect, test } from 'vitest'
import { stopColor } from '@/lib/stops'
import { inspectLayout, LANE_UNDER, paintOrder, stopOnBox, type StageBox } from './inspect-view'

const box = (x: number, y: number, z: number, size = 1): StageBox => ({ x, y, z, length: size, width: size, height: size, color: stopColor(1) })
const HOLD = { length: 6, width: 2.1, height: 2.1 }

describe('paintOrder', () => {
  test('what stands further from the viewer is painted first', () => {
    const near = box(0, 0, 0)
    const far = box(0.5, 1, 0)
    expect(paintOrder([near, far])).toEqual([far, near])
  })

  test('what carries is painted before what it carries', () => {
    const under = box(0, 0, 0)
    const over = box(0, 0, 1)
    expect(paintOrder([over, under])).toEqual([under, over])
  })

  test('boxes that never cover one another keep the order of the plan', () => {
    const boxes = [box(3, 0, 0), box(1, 1, 0), box(0, 0, 0)]
    expect(paintOrder(boxes)).toEqual(boxes)
  })

  test('every box comes out once, whatever the plan', () => {
    const boxes = Array.from({ length: 300 }, (_, index) => box((index % 20) * 0.3, (index % 3) * 0.5, (index % 7) * 0.3, 0.4))
    expect(new Set(paintOrder(boxes)).size).toBe(300)
  })
})

test('a box names its stop only while every stop still has its own colour', () => {
  expect(stopOnBox(stopColor(3), 4)).toBe(3)
  expect(stopOnBox(stopColor(3), 9)).toBeNull()
  expect(stopOnBox('tomato', 4)).toBeNull()
})

describe('inspectLayout', () => {
  const at = (width: number, height: number, panel: number, holds = [HOLD, HOLD, HOLD]) => inspectLayout({ width, height, panel, holds })

  test.each([
    [1440, 690, 456],
    [1366, 540, 456],
    [1024, 560, 456],
    [390, 345, 0],
  ])('%i × %i: labels, the whole truck and the panel do not meet', (width, height, panel) => {
    const layout = at(width, height, panel)
    const front = layout.rear + (HOLD.length + 2.6) * layout.metre
    expect(layout.rear - 0.5 * layout.metre).toBeGreaterThanOrEqual(layout.label)
    expect(front).toBeLessThanOrEqual(width - panel)
    expect(layout.lane * 3 + layout.bar).toBeCloseTo(height, 6)
    expect((layout.top + LANE_UNDER) * layout.metre).toBeLessThanOrEqual(layout.lane + 1e-6)
  })

  test('the scan runs over the longest hold, and one plan gets the whole height', () => {
    const layout = at(1440, 690, 456, [HOLD, { ...HOLD, length: 9 }])
    expect(layout.run).toBeCloseTo(9 * layout.metre, 6)
    expect(at(1440, 690, 456, [HOLD]).metre).toBeGreaterThan(at(1440, 690, 456).metre)
  })
})
