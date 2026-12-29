import { describe, expect, test } from 'vitest'
import { MAX_SPILL, TRUCK_SLOTS } from './plan-load'
import { truckDrawing } from './truck-geometry'

const drawing = truckDrawing()
const pairsOf = (points: string) => points.split(' ').map((pair) => pair.split(',').map(Number))

describe('truckDrawing', () => {
  test('has a slot for every box of a full truck and room for every spilled box', () => {
    expect(drawing.slots).toHaveLength(TRUCK_SLOTS)
    expect(drawing.spill).toHaveLength(MAX_SPILL)
    expect(new Set([...drawing.slots, ...drawing.spill].map((box) => box.key)).size).toBe(TRUCK_SLOTS + MAX_SPILL)
  })

  test('every point of every part and box lies inside the view box', () => {
    const [, , width = 0, height = 0] = drawing.viewBox.split(' ').map(Number)
    const all = [
      ...[...drawing.back, ...drawing.front].map((part) => part.points),
      ...[...drawing.slots, ...drawing.spill].flatMap((box) => [box.faces.left, box.faces.right, box.faces.top]),
    ].flatMap(pairsOf)
    for (const [x = Number.NaN, y = Number.NaN] of all) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(width)
      expect(y).toBeLessThanOrEqual(height)
    }
  })

  test('boxes load from the front wall to the door, bottom layer first, so a few boxes sit deep in the truck', () => {
    // Ô 0–8 là đoạn sát vách trước: ba tầng, mỗi tầng ba ô; độ sâu (chỉ số tổng) không giảm theo tầng
    const firstColumn = drawing.slots.slice(0, 9).map((box) => box.depth)
    expect(firstColumn).toStrictEqual([0, 1, 2, 1, 2, 3, 2, 3, 4])
    expect(drawing.slots[9]?.depth).toBe(1)
    expect(drawing.slots.at(-1)?.depth).toBe(5 + 2 + 2)
  })

  test('box colours cycle through four delivery-stop colours, one per row across the truck', () => {
    expect(drawing.slots.slice(0, 12).map((box) => box.stop)).toStrictEqual([1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4])
    expect(new Set(drawing.slots.map((box) => box.stop))).toStrictEqual(new Set([1, 2, 3, 4]))
  })

  test('the parts the stylesheet paints are all there', () => {
    const classes = new Set([...drawing.back, ...drawing.front].map((part) => part.className))
    for (const name of ['plan-truck-floor', 'plan-truck-wall-far', 'plan-truck-wall-side', 'plan-truck-skirt', 'plan-truck-door', 'plan-truck-roof', 'plan-truck-wheel', 'plan-truck-cab-left']) {
      expect(classes).toContain(name)
    }
  })
})
