import { describe, expect, test } from 'vitest'
import { aheadOf, LANE_HALF, ROAD, ROAD_EDGE, roadFade, roadPoint, roadStrip } from '@/features/viewer3d/drive/road-geometry'
import { roadsideScenery } from '@/features/viewer3d/drive/road-scenery'

const SHARP = 1 / 38
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

describe('đường quanh xe', () => {
  test('đường thẳng: phía trước là đầu xe (x âm)', () => {
    const ahead = roadPoint(20, 1.5, 0)
    expect(ahead.x).toBeCloseTo(-20)
    expect(ahead.z).toBeCloseTo(1.5)
  })

  test('độ cong dương là rẽ trái (z dương), phía sau xe cũng còn trong khúc cua', () => {
    expect(roadPoint(20, 0, SHARP).z).toBeGreaterThan(3)
    expect(roadPoint(20, 0, -SHARP).z).toBeLessThan(-3)
    expect(roadPoint(-10, 0, SHARP).z).toBeGreaterThan(0)
    expect(roadPoint(0, 0, SHARP)).toMatchObject({ x: expect.closeTo(0), z: expect.closeTo(0) })
  })

  test('uốn cong không kéo giãn đường: đi 1 m trên tim đường vẫn là 1 m', () => {
    for (const bend of [0, 1e-6, SHARP / 4, SHARP]) {
      for (let s = -40; s < 50; s += 5) expect(gap(roadPoint(s, 0, bend), roadPoint(s + 0.1, 0, bend))).toBeCloseTo(0.1, 5)
      expect(gap(roadPoint(12, 0, bend), roadPoint(12, 4, bend))).toBeCloseTo(4, 6)
    }
  })

  test('thẳng dần thành cong mà không nhảy', () => {
    expect(gap(roadPoint(50, 5, 9e-5), roadPoint(50, 5, 1.1e-4))).toBeLessThan(0.03)
  })

  test('làn xe đủ rộng cho xe rộng nhất, mặt đường phủ hết cả hai làn', () => {
    expect(LANE_HALF).toBeGreaterThan(2.55 / 2 + 0.4)
    expect(ROAD_EDGE.right).toBeLessThan(-LANE_HALF)
    expect(ROAD_EDGE.left).toBeGreaterThan(LANE_HALF * 3)
  })

  test('dải đường phủ đủ dài, đủ rộng và rẻ', () => {
    const strip = roadStrip()
    const s = strip.position.filter((_, i) => i % 3 === 0), lateral = strip.position.filter((_, i) => i % 3 === 2)
    expect(Math.min(...s)).toBeCloseTo(-ROAD.behind)
    expect(Math.max(...s)).toBeCloseTo(ROAD.ahead)
    expect(Math.min(...lateral)).toBeLessThan(ROAD_EDGE.right - 10)
    expect(Math.max(...lateral)).toBeGreaterThan(ROAD_EDGE.left + 8)
    // Không tự gấp lại ở phía trong khúc cua gắt nhất
    expect(Math.max(...lateral.map(Math.abs))).toBeLessThan(1 / SHARP)
    expect(strip.index.length / 3).toBeLessThanOrEqual(900)
  })
})

describe('vật bên đường', () => {
  test('lùi lại đúng quãng xe đi, hết tầm phía sau thì quay lên phía trước', () => {
    expect(aheadOf(30, 0)).toBeCloseTo(30)
    expect(aheadOf(30, 12)).toBeCloseTo(18)
    const length = ROAD.ahead + ROAD.behind
    for (const travel of [0, 17.3, 240, 903]) {
      const s = aheadOf(30, travel)
      expect(s).toBeGreaterThanOrEqual(-ROAD.behind)
      expect(s).toBeLessThan(ROAD.ahead)
      expect(((30 - travel - s) / length) % 1).toBeCloseTo(0, 6)
    }
  })

  test('chỗ quay vòng nằm ngoài tầm nhìn', () => {
    expect(roadFade(-ROAD.behind)).toBe(0)
    expect(roadFade(ROAD.ahead)).toBe(0)
    expect(roadFade(0)).toBe(1)
    expect(roadFade(10)).toBe(1)
  })

  test('cả cảnh dưới 8.000 tam giác; đường, vạch và cột mốc của tier thấp dưới 1.500', () => {
    const scenery = roadsideScenery()
    expect(scenery.position.length / 9).toBeLessThan(8_000 - 900)
    expect(scenery.position.length / 9).toBeGreaterThan(600)
    expect(roadStrip().index.length / 3 + 60).toBeLessThanOrEqual(1_500)
  })

  test('không vật nào nằm trên mặt đường hay lơ lửng', () => {
    const { position, anchor } = roadsideScenery()
    const byAnchor = new Map<string, { low: number }>()
    for (let i = 0; i < anchor.length; i += 1) {
      const y = position[i * 3 + 1], lateral = position[i * 3 + 2]
      // Dưới 4,6 m (cao hơn xe) mọi thứ đứng ngoài mép đường; trên đó chỉ có tay cột đèn vươn ra
      if (y < 4.6) expect(lateral < ROAD_EDGE.right || lateral > ROAD_EDGE.left).toBe(true)
      const key = `${anchor[i]}:${lateral < 0}`
      byAnchor.set(key, { low: Math.min(byAnchor.get(key)?.low ?? Infinity, y) })
    }
    for (const { low } of byAnchor.values()) expect(low).toBeCloseTo(0)
  })

  test('nửa cảnh của tier vừa vẫn rải đều hai bên, suốt chiều dài', () => {
    const { position, anchor, halfVertices } = roadsideScenery()
    expect(halfVertices % 3).toBe(0)
    expect(halfVertices).toBeLessThan(anchor.length * 0.62)
    for (const side of [-1, 1]) {
      const anchors = Array.from(anchor.slice(0, halfVertices)).filter((_, i) => Math.sign(position[i * 3 + 2]) === side)
      const sorted = [...new Set(anchors)].sort((a, b) => a - b)
      const largest = Math.max(...sorted.slice(1).map((a, i) => a - sorted[i]))
      expect(largest).toBeLessThan(30)
    }
  })

  test('mỗi lần gọi ra đúng một cảnh', () => {
    expect(roadsideScenery()).toEqual(roadsideScenery())
  })
})
