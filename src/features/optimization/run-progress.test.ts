import { describe, expect, test } from 'vitest'
import { runProgressView } from './run-progress'

describe('runProgressView', () => {
  test('before any progress event the fraction is unknown and the counts come from the trip', () => {
    expect(runProgressView(null, 132)).toMatchObject({ total: 132, done: 0, checked: 0, workload: 396, fraction: null })
    expect(runProgressView({ total: 132, stage: 'reserve', plans: {} }, 0)).toMatchObject({ total: 132, checked: 0, workload: 396, fraction: null })
  })

  test('the fraction is the packages checked across the three plans over three times the total', () => {
    const view = runProgressView({ total: 10, stage: 'pack', plans: { GON_NHAT: { placed: 10, total: 10 }, GOM_DIEM_GIAO: { placed: 5, total: 10 } } }, 0)
    expect(view).toMatchObject({ done: 1, checked: 15, workload: 30, fraction: 0.5 })
    expect(view.plans).toStrictEqual([
      { objective: 'GON_NHAT', placed: 10 },
      { objective: 'GOM_DIEM_GIAO', placed: 5 },
      { objective: 'VUNG_NHAT', placed: undefined },
    ])
  })

  test('a plan that reports more than the total counts as the total', () => {
    const view = runProgressView({ total: 4, stage: 'pack', plans: { GON_NHAT: { placed: 9, total: 4 }, GOM_DIEM_GIAO: { placed: 4, total: 4 }, VUNG_NHAT: { placed: 4, total: 4 } } }, 0)
    expect(view).toMatchObject({ done: 3, checked: 12, workload: 12, fraction: 1 })
  })

  test('a reported zero is known progress, not an unknown one', () => {
    expect(runProgressView({ total: 8, stage: 'pack', plans: { GON_NHAT: { placed: 0, total: 8 } } }, 0).fraction).toBe(0)
  })
})
