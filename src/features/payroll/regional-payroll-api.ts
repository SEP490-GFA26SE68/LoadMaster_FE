import { api, ApiError } from '@/lib/api-client'
import type { Region } from '@/lib/mock-db/region-model'

import { PAYROLL_CAPABILITIES } from './payroll-api'

export type RegionalRate = {
  region: Region
  minimumMonthly: number
  minimumHourly: number
  hourly: number
  locked: boolean
  decree: string
  minimumEffectiveFrom: string
  syncedAt: string | null
  monthly: number
  effectiveFrom: string | null
}

const path = '/api/company/regional-payroll'

export async function fetchRegionalRates(period: string): Promise<RegionalRate[]> {
  if (!PAYROLL_CAPABILITIES.server) throw new ApiError('NOT_SUPPORTED')
  return api().get(`${path}/settings`, { query: { month: `${period}-01` } })
}

export async function resetRegionalRates(period: string): Promise<void> {
  if (!PAYROLL_CAPABILITIES.server) throw new ApiError('NOT_SUPPORTED')
  await api().post(`${path}/reset`, { body: { effectiveFrom: `${period}-01` } })
}

export async function syncMinimumWages(): Promise<void> {
  if (!PAYROLL_CAPABILITIES.server) throw new ApiError('NOT_SUPPORTED')
  await api().post(`${path}/sync`, { body: {} })
}

export type RateChange = { region: Region; period: string } & (
  | { monthly: number; hourly: number }
  | { monthly: null; hourly?: never }
)

export async function changeRegionalRate({ region, period, monthly, hourly }: RateChange): Promise<void> {
  if (!PAYROLL_CAPABILITIES.server) throw new ApiError('NOT_SUPPORTED')
  const effectiveFrom = `${period}-01`
  if (monthly === null) {
    await api().delete(`${path}/${region}`, { query: { effectiveFrom } })
  } else {
    await api().put(`${path}/${region}`, { body: { effectiveFrom, monthly, hourly } })
  }
}
