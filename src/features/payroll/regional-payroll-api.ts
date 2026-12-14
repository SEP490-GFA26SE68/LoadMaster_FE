import { api, ApiError } from '@/lib/api-client'
import type { Region } from '@/lib/mock-db/region-model'

import { PAYROLL_CAPABILITIES } from './payroll-api'

export type RegionalRate = {
  region: Region
  minimumMonthly: number
  monthly: number
  effectiveFrom: string | null
}

const path = '/api/company/regional-payroll'

export async function fetchRegionalRates(period: string): Promise<RegionalRate[]> {
  if (!PAYROLL_CAPABILITIES.server) throw new ApiError('NOT_SUPPORTED')
  return api().get(`${path}/settings`, { query: { month: `${period}-01` } })
}

export type RateChange = { region: Region; period: string; monthly: number | null }

export async function changeRegionalRate({ region, period, monthly }: RateChange): Promise<void> {
  if (!PAYROLL_CAPABILITIES.server) throw new ApiError('NOT_SUPPORTED')
  const effectiveFrom = `${period}-01`
  if (monthly === null) {
    await api().delete(`${path}/${region}`, { query: { effectiveFrom } })
  } else {
    await api().put(`${path}/${region}`, { body: { effectiveFrom, monthly } })
  }
}
