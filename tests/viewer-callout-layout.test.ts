import { describe, expect, it } from 'vitest'
import { leaderEnd, placeCallout, type ScreenRect } from '@/features/viewer3d/scene/callout-layout'

const frame = { width: 1000, height: 600 }
const size = { width: 160, height: 40 }
const rect = (x: number, y: number, width: number, height: number): ScreenRect => ({ x, y, width, height })
const boxOf = (center: { x: number; y: number }): ScreenRect => rect(center.x, center.y, size.width, size.height)
const overlaps = (a: ScreenRect, b: ScreenRect) => Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.y - b.y) < (a.height + b.height) / 2

describe('chỗ đặt nhãn neo', () => {
  it('không vướng gì thì giữ đúng chỗ mong muốn', () => {
    expect(placeCallout({ anchor: { x: 500, y: 300 }, offset: [0, -100], size, frame, avoid: [] })).toEqual({ x: 500, y: 200 })
  })

  it('luôn nằm trọn trong khung, cách mép 12 px', () => {
    expect(placeCallout({ anchor: { x: 10, y: 5 }, offset: [0, -100], size, frame, avoid: [] })).toEqual({ x: 92, y: 32 })
  })

  it('không đè lên nhãn đã đặt trước, và chọn chỗ gần nhất', () => {
    const other = rect(500, 210, 160, 40)
    const placed = placeCallout({ anchor: { x: 500, y: 300 }, offset: [0, -100], size, frame, avoid: [other] })
    expect(overlaps(boxOf(placed), other)).toBe(false)
    expect(Math.hypot(placed.x - 500, placed.y - 200)).toBeLessThan(60)
  })

  it('không đè lên hai nhãn đứng sát nhau', () => {
    const others = [rect(500, 200, 160, 40), rect(500, 244, 160, 40)]
    const placed = placeCallout({ anchor: { x: 500, y: 300 }, offset: [0, -90], size, frame, avoid: others })
    for (const other of others) expect(overlaps(boxOf(placed), other)).toBe(false)
  })

  it('tránh đè lên chính kiện nó chỉ vào', () => {
    const subject = rect(500, 360, 200, 140)
    const placed = placeCallout({ anchor: { x: 500, y: 290 }, offset: [0, 20], size, frame, avoid: [], subject })
    expect(overlaps(boxOf(placed), subject)).toBe(false)
  })

  it('kiện chiếm phần lớn khung (camera áp sát) thì không né kiện nữa', () => {
    const subject = rect(500, 300, 900, 560)
    expect(placeCallout({ anchor: { x: 500, y: 200 }, offset: [0, -60], size, frame, avoid: [], subject })).toEqual({ x: 500, y: 140 })
  })

  it('đã né sang một chỗ thì ở yên chỗ đó khi chỗ khác chỉ gần hơn chút ít', () => {
    const other = rect(500, 199, 160, 40)
    const input = { anchor: { x: 500, y: 300 }, offset: [0, -100] as [number, number], size, frame, avoid: [other] }
    const up = placeCallout({ ...input, avoid: [rect(500, 201, 160, 40)] })
    const kept = placeCallout({ ...input, previous: up })
    expect(kept).toEqual(up)
    expect(placeCallout(input)).not.toEqual(up)
  })

  it('hết vướng thì về chỗ mong muốn', () => {
    expect(placeCallout({ anchor: { x: 500, y: 300 }, offset: [0, -100], size, frame, avoid: [], previous: { x: 500, y: 150 } })).toEqual({ x: 500, y: 200 })
  })

  it('đường dẫn chạm mép gần nhất của nhãn', () => {
    expect(leaderEnd(0, -100, 80, 20)).toEqual([0, -80])
    expect(leaderEnd(0, 100, 80, 20)).toEqual([0, 80])
    expect(leaderEnd(150, -10, 80, 20)).toEqual([70, -10])
    expect(leaderEnd(-150, 10, 80, 20)).toEqual([-70, 10])
  })
})
