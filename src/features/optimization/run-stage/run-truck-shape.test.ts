import { describe, expect, it } from 'vitest'
import type { IsoSize } from '@/lib/isometric'
import { crossSection, runView } from './run-truck-shape'

const TRUCK: IsoSize = { length: 7.2, width: 2.35, height: 2.4 }
const VAN: IsoSize = { length: 2.3, width: 1.4, height: 1.3 }
const LONG: IsoSize = { length: 9.6, width: 2.35, height: 2.6 }

const pointsOf = (text: string) => [...text.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }))

describe('runView', () => {
  it.each([['xe tải', TRUCK], ['xe van', VAN], ['xe dài', LONG]])('giữ trọn %s trong khung nhìn', (_, size) => {
    const view = runView(size)
    const [, , width = 0, height = 0] = view.viewBox.split(' ').map(Number)
    const wheels = view.wheels.map((wheel) => {
      const [, , , , x = NaN, y = NaN] = wheel.matrix.replace(/matrix\(|\)/g, '').split(' ').map(Number)
      return { x, y: y + wheel.radius * 0.9 }
    })
    const drawn = [view.cab.side, view.cab.top, view.cab.window, view.chassis, view.deck.left, view.deck.right, view.roof, view.posts, view.ticks]
      .flatMap(pointsOf)
      .concat(wheels)
    for (const point of drawn) {
      expect(point.x).toBeGreaterThanOrEqual(0)
      expect(point.x).toBeLessThanOrEqual(width)
      expect(point.y).toBeGreaterThanOrEqual(0)
      expect(point.y).toBeLessThanOrEqual(height)
    }
  })

  it('đặt chiều dài thùng nằm ngang màn: cửa sau ở bên phải, thấp hơn vách trước', () => {
    const { x, y } = runView(TRUCK).along(TRUCK.length)
    expect(x).toBeGreaterThan(300)
    expect(y).toBeGreaterThan(0)
    expect(y).toBeLessThan(x / 3)
  })

  it('giữ đúng tỉ lệ lòng thùng: đoạn dời dài gấp đôi thì trên hình dài gấp đôi', () => {
    const view = runView(VAN)
    expect(view.along(2).x).toBeCloseTo(view.along(1).x * 2, 6)
  })

  it('kẻ một vạch mỗi mét trong lòng thùng', () => {
    expect(runView(TRUCK).ticks.match(/M/g)).toHaveLength(7)
    expect(runView(VAN).ticks.match(/M/g)).toHaveLength(2)
  })

  it('xe dài có hai cầu sau, xe ngắn có một', () => {
    expect(runView(LONG).wheels).toHaveLength(3)
    expect(runView(VAN).wheels).toHaveLength(2)
  })
})

describe('crossSection', () => {
  it('nằm đúng chỗ: dời dọc thùng bằng độ dời của khung nhìn', () => {
    const view = runView(TRUCK)
    const start = pointsOf(crossSection(TRUCK, 0, view.project))[0]!
    const end = pointsOf(crossSection(TRUCK, 5.12, view.project))[0]!
    const moved = view.along(5.12)
    expect(end.x - start.x).toBeCloseTo(moved.x, 0)
    expect(end.y - start.y).toBeCloseTo(moved.y, 0)
  })
})
