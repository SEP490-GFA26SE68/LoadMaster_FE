import { describe, expect, it } from 'vitest'
import type { BayRoad, DockBay } from '../../dock-types'
import { onTheRoad } from './yard-road'

const road = (patch: Partial<BayRoad>): BayRoad => ({ done: 1, total: 3, next: null, stops: [], position: { progress: 0.4, located: true }, incidents: 0, isMockResult: true, ...patch })
const bay = (code: string, patch: Partial<DockBay> = {}) => ({ code, departureAt: '2026-09-14T01:30:00Z', state: 'inTransit', road: road({}), ...patch }) as DockBay

describe('onTheRoad', () => {
  it('chỉ vẽ xe đang chạy có vị trí thật, xếp theo phần tuyến đã đi', () => {
    const trucks = onTheRoad([
      bay('FAR', { road: road({ position: { progress: 0.8, located: true } }) }),
      bay('NEAR'),
      bay('COUNTED', { road: road({ position: { progress: 0.3, located: false } }) }),
      bay('UNKNOWN', { road: road({ position: null }) }),
      bay('HOME', { state: 'loaded', road: null }),
      bay('DONE', { state: 'delivered' }),
    ])
    expect(trucks.map(({ code, progress }) => [code, progress])).toEqual([['NEAR', 0.4], ['FAR', 0.8]])
  })
})
