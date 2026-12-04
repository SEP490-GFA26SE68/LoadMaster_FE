import { describe, expect, test } from 'vitest'
import { planFigures } from './plan-figures'

/** Số của danh mục gói production (04/12/2026): Basic 1.200.000 đ / 3.000 credit, Pro 3.500.000 / 10.000, Ultimate 7.900.000 / 30.000. */
const COSTS = { runCost: 2, rerunCost: null }

describe('planFigures', () => {
  test('runs per month = monthly credits ÷ credits per run; price per run rounded to 10 đ', () => {
    expect(planFigures({ priceVnd: 1_200_000, monthlyCredits: 3_000 }, COSTS)).toStrictEqual({ runs: 1_500, perRunVnd: 800, reruns: null })
    expect(planFigures({ priceVnd: 3_500_000, monthlyCredits: 10_000 }, COSTS)).toStrictEqual({ runs: 5_000, perRunVnd: 700, reruns: null })
    // 7.900.000 ÷ 15.000 = 526,67 → 530
    expect(planFigures({ priceVnd: 7_900_000, monthlyCredits: 30_000 }, COSTS)).toStrictEqual({ runs: 15_000, perRunVnd: 530, reruns: null })
  })

  test('an odd credit count rounds the runs down', () => {
    expect(planFigures({ priceVnd: 100_000, monthlyCredits: 5 }, COSTS).runs).toBe(2)
  })

  test('reruns only when the source has a rerun price', () => {
    expect(planFigures({ priceVnd: 1_200_000, monthlyCredits: 3_000 }, { runCost: 2, rerunCost: 1 }).reruns).toBe(3_000)
    expect(planFigures({ priceVnd: 1_200_000, monthlyCredits: 3_000 }, { runCost: 2, rerunCost: 0 }).reruns).toBeNull()
  })

  test('an unlimited plan has no count and no price per run', () => {
    expect(planFigures({ priceVnd: 7_900_000, monthlyCredits: null }, { runCost: 2, rerunCost: 1 })).toStrictEqual({ runs: null, perRunVnd: null, reruns: null })
  })

  test('a plan with fewer credits than one run has 0 runs and no price per run', () => {
    expect(planFigures({ priceVnd: 50_000, monthlyCredits: 1 }, { runCost: 2, rerunCost: 2 })).toStrictEqual({ runs: 0, perRunVnd: null, reruns: null })
  })
})
