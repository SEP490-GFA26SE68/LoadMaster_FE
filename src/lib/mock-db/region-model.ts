export type Region = 'I' | 'II' | 'III' | 'IV'

export const REGIONS: readonly Region[] = ['I', 'II', 'III', 'IV'] as const

export function isRegion(value: unknown): value is Region {
  return value === 'I' || value === 'II' || value === 'III' || value === 'IV'
}
