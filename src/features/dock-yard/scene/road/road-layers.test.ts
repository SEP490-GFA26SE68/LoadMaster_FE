import { describe, expect, it } from 'vitest'
import { loopOffset, ROAD_LAYERS, roadLayout, sunAt, TRUCK_M } from './road-layers'

const truckRight = ({ truck, metre }: ReturnType<typeof roadLayout>) => truck + TRUCK_M * metre

describe('roadLayout', () => {
  it('bảng thông tin che bên phải thì xe và biển nằm trọn trong phần còn lại', () => {
    for (const [width, height] of [[1440, 760], [1366, 640], [1920, 940]] as const) {
      const layout = roadLayout({ width, height, panel: 456 })
      expect(layout.truck).toBeGreaterThanOrEqual(12)
      expect(truckRight(layout)).toBeLessThan(width - 456)
      expect(layout.signAt + 2.45 * layout.sign).toBeLessThanOrEqual(width - 456)
    }
  })

  it('điện thoại: biển đứng trước đầu xe, mặt biển đủ rộng cho chữ và không chạm mép trên', () => {
    for (const width of [320, 390, 430, 540]) {
      const layout = roadLayout({ width, height: 336, panel: 0 })
      expect(truckRight(layout)).toBeLessThanOrEqual(layout.signAt - 2.45 * layout.sign)
      expect(layout.signAt + 2.45 * layout.sign).toBeLessThanOrEqual(width - 4)
      expect(4.9 * layout.sign).toBeGreaterThanOrEqual(135)
      expect(layout.ground + 1.3 * layout.metre + layout.signHeight).toBeLessThanOrEqual(336 - 8)
      expect(layout.signHeight).toBeGreaterThan(2.8 * layout.sign)
    }
  })

  it('đường nằm trên thanh giờ', () => {
    const layout = roadLayout({ width: 1440, height: 760, panel: 456 })
    expect(layout.ground).toBeGreaterThan(layout.bar)
  })
})

describe('loopOffset', () => {
  it('lớp càng xa trôi càng chậm, và lặp lại sau đúng một chu kỳ', () => {
    const layout = roadLayout({ width: 1440, height: 760, panel: 456 })
    const [ridge, lane] = [ROAD_LAYERS.find(({ name }) => name === 'ridge'), ROAD_LAYERS.find(({ name }) => name === 'lane')]
    if (!ridge || !lane) throw new Error('Thiếu lớp')
    expect(loopOffset(ridge, layout, 10)).toBeLessThan(loopOffset(lane, layout, 10))
    expect(loopOffset(lane, layout, lane.period + 3)).toBeCloseTo(loopOffset(lane, layout, 3), 5)
  })
})

describe('sunAt', () => {
  it('mọc bên trái, giữa trưa cao nhất, lặn bên phải; ban đêm không có', () => {
    const [morning, noon, evening] = [390, 717, 1050].map(sunAt)
    expect(morning?.x).toBeLessThan(noon?.x ?? 0)
    expect(noon?.y).toBeGreaterThan(morning?.y ?? 1)
    expect(evening?.x).toBeGreaterThan(noon?.x ?? 1)
    expect(sunAt(60)).toBeNull()
  })
})
