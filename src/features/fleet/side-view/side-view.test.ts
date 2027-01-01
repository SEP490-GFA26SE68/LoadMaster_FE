import { expect, test } from 'vitest'
import { SIDE_VIEW_MAX_PX, SIDE_VIEW_MIN_PX, sideViewOf } from './side-view'

// Lòng thùng của ba xe seed, cm và kg
const SUZUKI = { innerLengthCm: 171, innerWidthCm: 130, innerHeightCm: 124, maxPayloadKg: 580 }
const HINO = { innerLengthCm: 520, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 3500 }
const HYUNDAI = { innerLengthCm: 720, innerWidthCm: 235, innerHeightCm: 240, maxPayloadKg: 9500 }

test('a longer truck is a longer picture, and every picture stays inside the slot of the table', () => {
  const widths = [SUZUKI, HINO, HYUNDAI].map((vehicle) => sideViewOf(vehicle).width)
  expect(widths).toEqual([...widths].sort((a, b) => a - b))
  for (const width of widths) {
    expect(width).toBeGreaterThanOrEqual(SIDE_VIEW_MIN_PX)
    expect(width).toBeLessThanOrEqual(SIDE_VIEW_MAX_PX)
  }
})

test('the cargo body keeps the declared length to height ratio', () => {
  const { box } = sideViewOf(HYUNDAI)
  // 720 cm dài, 240 cm cao cộng 6 cm nóc: 2,93
  expect(box.width / box.height).toBeCloseTo(2.93, 1)
})

test('the declared body style decides the shape; without one a small van is a van and a truck is a truck', () => {
  expect(sideViewOf(SUZUKI).body).toBeNull()
  expect(sideViewOf(HINO).body).toBe('TRUCK_BOX')
  expect(sideViewOf({ ...HINO, bodyStyle: 'TRUCK_FLATBED' }).body).toBe('TRUCK_FLATBED')
  expect(sideViewOf({ ...HINO, bodyStyle: null }).body).toBe('TRUCK_BOX')
})

test('a declared cooling unit is drawn, and only then', () => {
  expect(sideViewOf(HINO).reefer).toBeNull()
  expect(sideViewOf({ ...HINO, obstacles: [{ type: 'COOLING_UNIT' }] }).reefer).not.toBeNull()
})

test('wheels stand on the ground under the cargo floor', () => {
  const view = sideViewOf(HYUNDAI)
  expect(view.wheels.length).toBeGreaterThanOrEqual(2)
  for (const wheel of view.wheels) {
    expect(Math.abs(wheel.y + wheel.r - view.groundY)).toBeLessThanOrEqual(0.5)
    expect(wheel.y).toBeGreaterThan(view.box.y + view.box.height)
  }
})
