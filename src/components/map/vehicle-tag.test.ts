import { expect, test } from 'vitest'
import { tagPlacement } from './vehicle-tag'

const FRAME = { width: 300, height: 200 }
const TAG = { width: 70, height: 20 }
const RADIUS = 16

test('away from the edges the tag stays centred under the marker', () => {
  expect(tagPlacement({ x: 150, y: 100 }, TAG, FRAME, RADIUS)).toStrictEqual({ shiftX: 0, above: false })
})

test('near the left or right edge the tag slides inwards just enough to stay whole', () => {
  // Nửa nhãn 35 px, chừa mép 4 px: tâm nhãn không lệch ra ngoài 39 px tính từ mép
  expect(tagPlacement({ x: 18, y: 100 }, TAG, FRAME, RADIUS).shiftX).toBe(21)
  expect(tagPlacement({ x: 290, y: 100 }, TAG, FRAME, RADIUS).shiftX).toBe(-29)
})

test('near the bottom edge the tag flips above the marker, unless there is no room above either', () => {
  expect(tagPlacement({ x: 150, y: 180 }, TAG, FRAME, RADIUS).above).toBe(true)
  expect(tagPlacement({ x: 150, y: 25 }, TAG, { width: 300, height: 50 }, RADIUS).above).toBe(false)
})

test('a marker panned out of the map takes its tag along', () => {
  expect(tagPlacement({ x: -200, y: 100 }, TAG, FRAME, RADIUS).shiftX).toBe(35)
  expect(tagPlacement({ x: 600, y: 100 }, TAG, FRAME, RADIUS).shiftX).toBe(-35)
})
