import { beforeEach, describe, expect, test } from 'vitest'

import {
  calculateMockRegionalPayroll,
  lockMockRegionalPayroll,
  REGIONAL_BASE_SALARY_2027,
  resetMockRegionalPayroll,
  setMockRegionalRate,
} from './db-regional-payroll'
import { createMockRegionalUser, resetMockRegionalUsers } from './db-regional-staff'

describe('regional 2027 payroll for 3 roles', () => {
  beforeEach(() => {
    resetMockRegionalUsers()
    resetMockRegionalPayroll()
  })

  test('switches dispatcher monthly and hourly rates together at the January boundary', async () => {
    const user = await createMockRegionalUser({ companyId: 'COMP-A', fullName: 'Dispatcher', role: 'dispatcher', region: 'I', active: true })
    const inputs = { [user.id]: { overtimeHours: 2 } }
    const dec = await calculateMockRegionalPayroll('COMP-A', '2026-12', inputs)
    const jan = await calculateMockRegionalPayroll('COMP-A', '2027-01', inputs)
    expect(dec.entries[0]?.totalSalaryVnd).toBe(5_361_000)
    expect(jan.entries[0]?.totalSalaryVnd).toBe(5_754_800)
  })

  test('calculates driver, dispatcher, and warehouse payroll using 2027 regional floors, overrides, penalties, and locked snapshot', async () => {
    const driver = await createMockRegionalUser({ companyId: 'COMP-A', fullName: 'Driver I', role: 'driver', region: 'I', active: true })
    const dispatcher = await createMockRegionalUser({ companyId: 'COMP-A', fullName: 'Disp II', role: 'dispatcher', region: 'II', active: true })
    const warehouse = await createMockRegionalUser({ companyId: 'COMP-A', fullName: 'Kho IV', role: 'warehouse', region: 'IV', active: true })

    expect(REGIONAL_BASE_SALARY_2027).toEqual({
      I: 5_700_000,
      II: 5_080_000,
      III: 4_450_000,
      IV: 4_040_000,
    })

    const draft = await calculateMockRegionalPayroll('COMP-A', '2027-01', {
      [driver.id]: { overrideBaseVnd: 10_000_000, productivityVnd: 500_000, handlingVnd: 200_000, kpiVnd: 300_000, penaltyVnd: 100_000 },
      [dispatcher.id]: { overrideBaseVnd: 4_000_000, overtimeVnd: 600_000, kpiVnd: 200_000, penaltyVnd: 80_000 },
      [warehouse.id]: { loadedKg: 100, ratePerKg: 1_000, kpiVnd: 0, penaltyVnd: 10_000_000 },
    })

    const dLine = draft.entries.find((e) => e.userId === driver.id)
    const dispLine = draft.entries.find((e) => e.userId === dispatcher.id)
    const whLine = draft.entries.find((e) => e.userId === warehouse.id)

    expect(dLine?.totalSalaryVnd).toBe(10_900_000) // max(5.7M, 10M) + 500k + 200k + 300k - 100k
    expect(dispLine?.totalSalaryVnd).toBe(5_800_000) // max(5.08M, 4M) + 600k + 200k - 80k
    expect(whLine?.totalSalaryVnd).toBe(0) // max(0, 4.04M + 100k - 10M) = 0

    await lockMockRegionalPayroll('COMP-A', '2027-01')
    await setMockRegionalRate('COMP-A', 'II', 7_000_000)

    // Locked period keeps its snapshot
    await expect(calculateMockRegionalPayroll('COMP-A', '2027-01', {})).rejects.toThrow(/locked|chốt/i)
  })
})
