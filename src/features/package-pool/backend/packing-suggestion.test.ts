import { describe, expect, test } from 'vitest'
import { isValidOrientation, ruleWarnings } from './packing-rules-check'
import { suggestPackingRules, type SuggestionInput } from './packing-suggestion'

const carton5: SuggestionInput = { packaging: 'CARTON_5PLY', contents: 'STANDARD', lengthCm: 50, widthCm: 40, heightCm: 35 }

describe('suggestPackingRules', () => {
  // Số kỳ vọng tính độc lập bằng máy theo McKee: 5,87 × 8.406 × √(0,007 × 1,8) ÷ (3 × 9,81 × 0,2) = 941,01 kg/m² × 0,2 m² = 188,2 kg
  test('5-ply carton of ordinary goods: free orientation, top load from the McKee estimate over the top face', () => {
    const suggestion = suggestPackingRules(carton5)!
    expect(suggestion.values).toEqual({ orientation: '0,1,2,3,4,5', uprightOnly: false, fragile: false, maxTopLoadKg: 188 })
    expect(suggestion.reasons.maxTopLoadKg).toEqual({
      code: 'TOP_LOAD_CARTON', packaging: 'CARTON_5PLY', lengthCm: 50, widthCm: 40, heightCm: 35, maxTopLoadKg: 188,
      ectNPerM: 8406, thicknessMm: 7, safetyFactor: 3,
    })
  })

  test('fragile goods keep upright and take nothing on top, whatever the packaging', () => {
    for (const packaging of ['CARTON_3PLY', 'WOOD_CRATE', 'SOFT_BAG'] as const) {
      const suggestion = suggestPackingRules({ ...carton5, packaging, contents: 'FRAGILE' })!
      expect(suggestion.values).toEqual({ orientation: '0,2', uprightOnly: true, fragile: true, maxTopLoadKg: 0 })
      expect(suggestion.reasons.maxTopLoadKg).toEqual({ code: 'TOP_LOAD_FRAGILE' })
      expect(suggestion.reasons.orientation).toEqual({ code: 'UPRIGHT', contents: 'FRAGILE' })
    }
  })

  test('liquid keeps height vertical but is not fragile: a wood crate still carries 2,500 kg/m²', () => {
    const suggestion = suggestPackingRules({ packaging: 'WOOD_CRATE', contents: 'LIQUID', lengthCm: 120, widthCm: 80, heightCm: 100 })!
    expect(suggestion.values).toEqual({ orientation: '0,2', uprightOnly: true, fragile: false, maxTopLoadKg: 2400 })
    expect(suggestion.reasons.maxTopLoadKg).toMatchObject({ code: 'TOP_LOAD', packaging: 'WOOD_CRATE', maxTopLoadKg: 2400 })
  })

  test('a soft bag takes nothing on top', () => {
    const suggestion = suggestPackingRules({ ...carton5, packaging: 'SOFT_BAG' })!
    expect(suggestion.values).toMatchObject({ fragile: false, maxTopLoadKg: 0 })
    expect(suggestion.reasons.maxTopLoadKg).toEqual({ code: 'TOP_LOAD_NONE', packaging: 'SOFT_BAG' })
  })

  test('stays inside the field limit, and a packaging that bears load never gets 0', () => {
    const top = (input: Partial<SuggestionInput>) => suggestPackingRules({ ...carton5, ...input })!.values.maxTopLoadKg
    expect(top({ packaging: 'WOOD_CRATE', lengthCm: 1500, widthCm: 1500 })).toBe(50_000)
    // 150 kg/m² × 0,0025 m² = 0,375 kg
    expect(top({ packaging: 'FOAM_BOX', lengthCm: 5, widthCm: 5, heightCm: 5 })).toBe(0.37)
  })

  test.each(['lengthCm', 'widthCm', 'heightCm'] as const)('missing %s gives no suggestion', (field) => {
    expect(suggestPackingRules({ ...carton5, [field]: Number.NaN })).toBeNull()
    expect(suggestPackingRules({ ...carton5, [field]: 0 })).toBeNull()
  })
})

describe('isValidOrientation (same rule as the server)', () => {
  test.each(['', '   ', '0', '0,2', ' 0 , 2 ', '0,1,2,3,4,5', 'LWH,WLH', 'lwh, wlh', 'HWL'])('accepts %j', (value) => {
    expect(isValidOrientation(value)).toBe(true)
  })
  test.each(['6', '0,LWH', 'LWH|WLH', '0,,2', '0;2', 'ABC', '-1', `${'0,'.repeat(50)}0`])('rejects %j', (value) => {
    expect(isValidOrientation(value)).toBe(false)
  })
})

describe('ruleWarnings', () => {
  const base = { orientation: '0,2', uprightOnly: true, fragile: false, maxTopLoadKg: 10 }
  test('a consistent set has no warning', () => {
    expect(ruleWarnings(base)).toEqual([])
    expect(ruleWarnings({ ...base, fragile: true, maxTopLoadKg: 0 })).toEqual([])
    expect(ruleWarnings({ ...base, fragile: true, maxTopLoadKg: undefined })).toEqual([])
  })
  test('keep upright with a lying orientation', () => {
    expect(ruleWarnings({ ...base, orientation: '0,1,2' })).toEqual(['UPRIGHT_LYING'])
    expect(ruleWarnings({ ...base, orientation: 'LWH,HWL' })).toEqual(['UPRIGHT_LYING'])
  })
  test('a fragile package with a top load above 0', () => {
    expect(ruleWarnings({ ...base, fragile: true })).toEqual(['FRAGILE_TOP_LOAD'])
  })
})
