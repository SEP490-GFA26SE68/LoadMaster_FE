import { describe, expect, test } from 'vitest'
import { boxFrame, truckSlices, TRUCK_FRAME, truckTop, type Slice } from './truck-parts'

const NATIVE = { length: 6.4, width: 2.35, height: 2.35 }
const area = (slices: readonly Slice[], side: 'from' | 'to') => slices.reduce((sum, { [side]: s }) => sum + (s.right - s.left) * (s.top - s.bottom), 0)
const edges = (slices: readonly Slice[], side: 'from' | 'to', axis: 'left' | 'right') => slices.map((slice) => slice[side][axis])

describe('truckSlices', () => {
  test('the photographed truck is drawn as it is', () => {
    const slices = truckSlices(NATIVE)
    for (const { from, to } of slices) {
      expect(to.left).toBeCloseTo(from.left, 6)
      expect(to.right).toBeCloseTo(from.right, 6)
      expect(to.bottom).toBeCloseTo(from.bottom, 6)
      expect(to.top).toBeCloseTo(from.top, 6)
    }
  })

  test('the slices cover the whole photograph once', () => {
    const { left, right, bottom, top } = TRUCK_FRAME
    expect(area(truckSlices(NATIVE), 'from')).toBeCloseTo((right - left) * (top - bottom), 6)
  })

  test.each([
    ['a city van box', { length: 2.7, width: 1.6, height: 1.5 }],
    ['the mini truck', { length: 1.9, width: 1.35, height: 1.2 }],
    ['a long truck', { length: 9.6, width: 2.4, height: 2.6 }],
  ])('%s: no gap, no overlap, nothing turned inside out', (_name, size) => {
    const slices = truckSlices(size)
    for (const { to } of slices) {
      expect(to.right).toBeGreaterThan(to.left)
      expect(to.top).toBeGreaterThan(to.bottom)
    }
    const width = Math.max(...edges(slices, 'to', 'right')) - Math.min(...edges(slices, 'to', 'left'))
    expect(width).toBeCloseTo(TRUCK_FRAME.right - TRUCK_FRAME.left + size.length - NATIVE.length, 6)
  })

  test('the wheels keep their shape on every truck', () => {
    for (const size of [NATIVE, { length: 2.7, width: 1.6, height: 1.5 }, { length: 9.6, width: 2.4, height: 2.6 }]) {
      const wheel = truckSlices(size).find(({ name }) => name === 'rear-wheel')
      expect(wheel && wheel.to.right - wheel.to.left).toBeCloseTo(1.3, 6)
    }
  })
})

describe('boxFrame', () => {
  const size = { length: 6, width: 2, height: 2 }

  test('the front wall is towards the cab, the rear door is at zero', () => {
    const atFront = boxFrame({ x: 0, y: 0, z: 0, length: 1, width: 1, height: 1 }, size)
    expect([atFront.left, atFront.right]).toEqual([5, 6])
    const atDoor = boxFrame({ x: 5, y: 0, z: 0, length: 1, width: 1, height: 1 }, size)
    expect([atDoor.left, atDoor.right]).toEqual([0, 1])
  })

  test('a box at the far (left) wall is seen higher than one at the near (right) wall', () => {
    const near = boxFrame({ x: 0, y: 0, z: 0, length: 1, width: 1, height: 1 }, size)
    const far = boxFrame({ x: 0, y: 1, z: 0, length: 1, width: 1, height: 1 }, size)
    expect(far.bottom).toBeGreaterThan(near.bottom)
    expect(far.bottom).toBeCloseTo(near.front + near.lid - 1 * Math.cos(Math.PI / 18), 6)
  })

  test('a box as big as the hold fills it exactly', () => {
    const full = boxFrame({ x: 0, y: 0, z: 0, length: 6, width: 2, height: 2 }, size)
    expect(full.bottom).toBeCloseTo(1.08 * Math.cos(Math.PI / 18) - Math.sin(Math.PI / 18), 6)
    expect(full.front + full.lid).toBeCloseTo(3.08 * Math.cos(Math.PI / 18) + Math.sin(Math.PI / 18), 6)
  })
})

test('a tall hold raises the top of the picture, a low one leaves the cab as the highest point', () => {
  expect(truckTop({ length: 5, width: 2, height: 1.5 })).toBe(truckTop({ length: 5, width: 2, height: 1.6 }))
  expect(truckTop({ length: 5, width: 2.4, height: 2.8 })).toBeGreaterThan(truckTop(NATIVE))
})
