import { describe, expect, test } from 'vitest'
import { MAX_SPILL, planLoad, TRUCK_SLOTS, truckFill } from './plan-load'

describe('planLoad', () => {
  test('a plan with no credit limit has no ratio', () => {
    expect(planLoad(2_000, null)).toStrictEqual({ kind: 'unlimited' })
  })

  test('the share of monthly credits used, rounded to a whole percent', () => {
    // 1.000 lần × 2 credit = 2.000 credit của ba gói mẫu
    expect(planLoad(2_000, 3_000)).toStrictEqual({ kind: 'fits', ratio: 2_000 / 3_000, percent: 67, tiny: false })
    expect(planLoad(2_000, 10_000)).toMatchObject({ kind: 'fits', percent: 20, tiny: false })
    expect(planLoad(2_000, 30_000)).toMatchObject({ kind: 'fits', percent: 7, tiny: false })
    expect(planLoad(3_000, 3_000)).toMatchObject({ kind: 'fits', ratio: 1, percent: 100 })
  })

  test('under one percent is "tiny", never rounded down to a plain 0 %', () => {
    expect(planLoad(100, 30_000)).toMatchObject({ kind: 'fits', percent: 0, tiny: true })
    expect(planLoad(0, 30_000)).toMatchObject({ kind: 'fits', percent: 0, tiny: false })
  })

  test('more than the plan holds is "over", with the credits needed', () => {
    expect(planLoad(4_000, 3_000)).toStrictEqual({ kind: 'over', ratio: 4_000 / 3_000, needed: 4_000 })
    expect(planLoad(10, 0)).toMatchObject({ kind: 'over', needed: 10 })
  })
})

describe('truckFill', () => {
  test('boxes inside round up so any use shows at least one box, and stop at a full truck', () => {
    expect(truckFill(planLoad(0, 3_000))).toStrictEqual({ inside: 0, spill: 0 })
    expect(truckFill(planLoad(100, 30_000))).toStrictEqual({ inside: 1, spill: 0 })
    // 2/3 × 54 = 36
    expect(truckFill(planLoad(2_000, 3_000))).toStrictEqual({ inside: 36, spill: 0 })
    expect(truckFill(planLoad(3_000, 3_000))).toStrictEqual({ inside: TRUCK_SLOTS, spill: 0 })
  })

  test('over the limit the truck is full and boxes spill out, more the further over, up to MAX_SPILL', () => {
    expect(truckFill(planLoad(3_100, 3_000))).toStrictEqual({ inside: TRUCK_SLOTS, spill: 1 })
    // vượt 1/3 → 5 × 1/3 ≈ 1,67 → 2
    expect(truckFill(planLoad(4_000, 3_000))).toStrictEqual({ inside: TRUCK_SLOTS, spill: 2 })
    expect(truckFill(planLoad(6_000, 3_000))).toStrictEqual({ inside: TRUCK_SLOTS, spill: MAX_SPILL })
    expect(truckFill(planLoad(60_000, 3_000))).toStrictEqual({ inside: TRUCK_SLOTS, spill: MAX_SPILL })
    expect(truckFill(planLoad(10, 0))).toStrictEqual({ inside: TRUCK_SLOTS, spill: MAX_SPILL })
  })

  test('an unlimited plan draws an empty truck', () => {
    expect(truckFill(planLoad(2_000, null))).toStrictEqual({ inside: 0, spill: 0 })
  })
})
