import { describe, expect, test } from 'vitest'
import type { AxleLoads } from '@/domain/metrics'
import { heaviestAxle, situationCounts, tripTotals } from '@/features/viewer3d/drive/drive-panel-facts'
import { driveStops, legFacts } from '@/features/viewer3d/drive/drive-facts'
import { benchmarkScene } from '@/test/scene'

const computed = (front: [number, number?], rear: [number, number?]): AxleLoads => ({
  status: 'computed',
  front: { positionXCm: -100, loadKg: front[0], limitKg: front[1] },
  rear: { positionXCm: 450, loadKg: rear[0], limitKg: rear[1] },
})

describe('nhóm trục nặng nhất của một chặng', () => {
  test('hai nhóm đều có giới hạn: so theo phần giới hạn đã dùng, không theo kg', () => {
    // Trục sau nặng hơn về kg nhưng mới dùng 60 %; trục trước dùng 90 %
    expect(heaviestAxle(computed([1800, 2000], [3000, 5000]))).toEqual({ group: 'front', load: { positionXCm: -100, loadKg: 1800, limitKg: 2000 } })
    expect(heaviestAxle(computed([1000, 2000], [4500, 5000]))?.group).toBe('rear')
  })

  test('một nhóm chưa khai giới hạn thì so theo kg', () => {
    expect(heaviestAxle(computed([1800, 2000], [3000]))?.group).toBe('rear')
    expect(heaviestAxle(computed([3200], [3000, 3100]))?.group).toBe('front')
  })

  test('xe không đủ dữ liệu trục thì không có số nào', () => {
    expect(heaviestAxle({ status: 'unavailable', reason: 'NO_AXLES' })).toBeNull()
  })
})

describe('số kiện dễ đổ, dễ trượt theo hai tình huống', () => {
  const model = benchmarkScene(132, 4)
  const cargo = { vehicle: model.vehicle, stops: model.stops, placements: model.placements }
  const leg = legFacts(cargo, driveStops(cargo), 0)

  test('mỗi tình huống đếm kiện đổ hoặc trượt trong tình huống đó, mỗi kiện một lần', () => {
    const packages = leg.restraint!.packages
    const inSituation = (situation: 'BRAKING' | 'CORNERING') => new Set(packages
      .filter((pkg) => pkg.tipsWhen.includes(situation) || pkg.slidesWhen.includes(situation)).map((pkg) => pkg.packageInstanceId)).size
    expect(situationCounts(leg)).toEqual({ CORNERING: inSituation('CORNERING'), BRAKING: inSituation('BRAKING') })
  })

  test('phương án chưa kiểm ổn định: không có số, không phải số 0', () => {
    expect(situationCounts({ ...leg, restraint: null })).toBeNull()
  })
})

describe('dòng tổng của cả chuyến', () => {
  const stop = (order: string[], movedIds: string[]) => ({ order, movedIds })

  test('cộng kiện dỡ, kiện phải dời và quãng đường', () => {
    expect(tripTotals([stop(['A', 'B'], []), stop(['C'], ['D', 'E'])], [{ km: 10, seconds: 600 }, { km: 4.5, seconds: 300 }]))
      .toEqual({ unloaded: 3, moved: 2, distance: { km: 14.5, seconds: 900 } })
  })

  test('chưa có tuyến thì tổng không có quãng đường', () => {
    expect(tripTotals([stop(['A'], [])], null)).toEqual({ unloaded: 1, moved: 0, distance: null })
  })
})
