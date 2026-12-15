import { getMockRegionalUser, type RegionalRole } from './db-regional-staff'
import type { Region } from './region-model'

export const REGIONAL_BASE_SALARY_2027: Readonly<Record<Region, number>> = {
  I: 5_700_000,
  II: 5_080_000,
  III: 4_450_000,
  IV: 4_040_000,
}

export type RegionalPayrollInput = {
  readonly overrideBaseVnd?: number
  readonly productivityVnd?: number
  readonly handlingVnd?: number
  readonly overtimeHours?: number
  readonly overtimeVnd?: number
  readonly loadedKg?: number
  readonly ratePerKg?: number
  readonly kpiVnd?: number
  readonly penaltyVnd?: number
}

export type RegionalPayrollEntry = {
  readonly userId: string
  readonly role: RegionalRole
  readonly region: Region
  readonly baseSalaryVnd: number
  readonly totalSalaryVnd: number
}

export type RegionalPayrollPeriod = {
  readonly companyId: string
  readonly period: string
  readonly status: 'DRAFT' | 'LOCKED'
  readonly entries: readonly RegionalPayrollEntry[]
}

const minimum2026: Readonly<Record<Region, number>> = {
  I: 5_310_000, II: 4_730_000, III: 4_140_000, IV: 3_700_000,
}
let customRates: Map<string, Partial<Record<Region, number>>> = new Map()
let periods: Map<string, RegionalPayrollPeriod> = new Map()

export function resetMockRegionalPayroll(): void {
  customRates = new Map()
  periods = new Map()
}

export async function setMockRegionalRate(companyId: string, region: Region, baseSalaryVnd: number): Promise<void> {
  const current = customRates.get(companyId)
  customRates.set(companyId, { ...current, [region]: baseSalaryVnd })
}

export async function calculateMockRegionalPayroll(
  companyId: string,
  period: string,
  inputs: Readonly<Record<string, RegionalPayrollInput>>,
): Promise<RegionalPayrollPeriod> {
  const key = `${companyId}:${period}`
  const existing = periods.get(key)
  if (existing?.status === 'LOCKED') {
    throw new Error('Payroll period is already locked')
  }

  const companyRates = customRates.get(companyId)
  const minimum = period < '2027-01' ? minimum2026 : REGIONAL_BASE_SALARY_2027
  const hourly = period < '2027-01'
    ? { I: 25_500, II: 22_700, III: 20_000, IV: 17_800 }
    : { I: 27_400, II: 24_400, III: 21_400, IV: 19_400 }
  const entries: RegionalPayrollEntry[] = []

  for (const [userId, input] of Object.entries(inputs)) {
    const user = getMockRegionalUser(userId)
    if (!user || user.companyId !== companyId) continue

    const regionalBase = Math.max(minimum[user.region], companyRates?.[user.region] ?? 0)
    const effectiveBase = Math.max(regionalBase, input.overrideBaseVnd ?? 0)
    const kpi = input.kpiVnd ?? 0
    const penalty = input.penaltyVnd ?? 0

    let total = effectiveBase
    if (user.role === 'driver') {
      total = effectiveBase + (input.productivityVnd ?? 0) + (input.handlingVnd ?? 0) + kpi - penalty
    } else if (user.role === 'dispatcher') {
      const overtime = input.overtimeHours === undefined
        ? input.overtimeVnd ?? 0
        : Math.round(hourly[user.region] * input.overtimeHours)
      total = effectiveBase + overtime + kpi - penalty
    } else if (user.role === 'warehouse') {
      total = Math.max(0, effectiveBase + (input.loadedKg ?? 0) * (input.ratePerKg ?? 0) + kpi - penalty)
    }

    entries.push({
      userId: user.id,
      role: user.role,
      region: user.region,
      baseSalaryVnd: effectiveBase,
      totalSalaryVnd: total,
    })
  }

  const saved: RegionalPayrollPeriod = {
    companyId,
    period,
    status: 'DRAFT',
    entries,
  }
  periods.set(key, saved)
  return saved
}

export async function lockMockRegionalPayroll(companyId: string, period: string): Promise<RegionalPayrollPeriod> {
  const key = `${companyId}:${period}`
  const existing = periods.get(key)
  if (!existing) throw new Error('Payroll period not found')
  const locked: RegionalPayrollPeriod = { ...existing, status: 'LOCKED' }
  periods.set(key, locked)
  return locked
}
