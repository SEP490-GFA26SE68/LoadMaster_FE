import { isRegion, type Region } from '@/lib/mock-db/region-model'

export type RegionLookupInput = { latitude: number; longitude: number }
export type RegionLookupResult = { region: Region; effectiveFrom: string; monthly: number; locality?: string | null }

export async function lookupWarehouseRegion(
  input: RegionLookupInput,
  request: (area: RegionLookupInput) => Promise<RegionLookupResult>,
): Promise<RegionLookupResult> {
  const { latitude, longitude } = input
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
    throw new Error('Invalid warehouse coordinates')
  }
  const result = await request({ latitude, longitude })
  if (!isRegion(result?.region) || !result.effectiveFrom || !Number.isSafeInteger(result.monthly) || result.monthly <= 0) {
    throw new Error('APIBox returned an invalid region payload')
  }
  return result
}
