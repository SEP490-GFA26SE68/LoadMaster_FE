import { describe, expect, test } from 'vitest'
import { isValidOrientation, ruleWarnings } from './packing-rules-check'
import { PACKING_ESTIMATES, suggestPackingRules, type SuggestionInput } from './packing-suggestion'

const carton5: SuggestionInput = { packaging: 'CARTON_5PLY', contents: 'STANDARD', lengthCm: 50, widthCm: 40, heightCm: 35, weightKg: 12 }

describe('suggestPackingRules', () => {
  // Số kỳ vọng tính độc lập bằng máy theo McKee: 5,87 × 8.406 × √(0,007 × 1,8) ÷ (3 × 9,81 × 0,2) = 941,01 kg/m²
  test('5-ply carton of ordinary goods: McKee σ, top load from the top face, layers from the weight', () => {
    const suggestion = suggestPackingRules(carton5)!
    expect(suggestion.values).toEqual({
      orientation: '0,1,2,3,4,5', uprightOnly: false, fragilityLevel: 0, stackable: true,
      topLoadCapacityKgM2: 941.01, maxTopLoadKg: 188, maxLayers: 16, minSupportRatio: 0.7,
    })
    expect(suggestion.reasons.maxTopLoadKg).toEqual({ code: 'TOP_LOAD', packaging: 'CARTON_5PLY', lengthCm: 50, widthCm: 40, heightCm: 35, maxTopLoadKg: 188, fragile: false })
    expect(suggestion.reasons.topLoadCapacityKgM2).toMatchObject({ code: 'SIGMA_MCKEE', ectNPerM: 8406, thicknessMm: 7, safetyFactor: 3, fragile: false })
    expect(suggestion.reasons.maxLayers).toEqual({ code: 'LAYERS', maxTopLoadKg: 188, weightKg: 12, layers: 16 })
  })

  test('fragile goods in a carton keep upright, get a higher fragility level and half the carton allowance', () => {
    const suggestion = suggestPackingRules({ ...carton5, packaging: 'CARTON_3PLY', contents: 'FRAGILE', lengthCm: 60, widthCm: 40 })!
    // 3 lớp 60 × 40: σ đủ 416,56 kg/m² → một nửa 208,28; 208,28 × 0,24 m² = 49,99 → 49 kg
    expect(suggestion.values).toMatchObject({ orientation: '0,2', uprightOnly: true, fragilityLevel: PACKING_ESTIMATES.fragilityLevel.FRAGILE, topLoadCapacityKgM2: 208.28, maxTopLoadKg: 49 })
    expect(suggestion.reasons.maxTopLoadKg).toMatchObject({ fragile: true })
    expect(suggestion.reasons.orientation).toEqual({ code: 'UPRIGHT', contents: 'FRAGILE' })
  })

  test('liquid keeps height vertical without halving a wood crate', () => {
    const suggestion = suggestPackingRules({ packaging: 'WOOD_CRATE', contents: 'LIQUID', lengthCm: 120, widthCm: 80, heightCm: 100, weightKg: 200 })!
    expect(suggestion.values).toMatchObject({ orientation: '0,2', uprightOnly: true, topLoadCapacityKgM2: 2500, maxTopLoadKg: 2400, maxLayers: 13 })
    expect(suggestion.reasons.topLoadCapacityKgM2).toEqual({ code: 'SIGMA_FIXED', packaging: 'WOOD_CRATE' })
  })

  test('a soft bag is not stacked: no top load, one layer, σ left empty', () => {
    const suggestion = suggestPackingRules({ ...carton5, packaging: 'SOFT_BAG' })!
    expect(suggestion.values).toMatchObject({ stackable: false, maxTopLoadKg: 0, maxLayers: 1, topLoadCapacityKgM2: null })
    expect(suggestion.reasons.maxLayers).toEqual({ code: 'LAYERS_NONE' })
    expect(suggestion.reasons.stackable).toEqual({ code: 'NOT_STACKABLE', packaging: 'SOFT_BAG' })
  })

  test('a package heavier than its allowance still gets at least one layer', () => {
    expect(suggestPackingRules({ ...carton5, packaging: 'FOAM_BOX', weightKg: 500 })!.values.maxLayers).toBe(1)
  })

  test.each(['lengthCm', 'widthCm', 'heightCm', 'weightKg'] as const)('missing %s gives no suggestion', (field) => {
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
  const base = { orientation: '0,2', uprightOnly: true, stackable: true, maxTopLoadKg: 10, maxLayers: 3 }
  test('a consistent set has no warning', () => expect(ruleWarnings(base)).toEqual([]))
  test('keep upright with a lying orientation', () => {
    expect(ruleWarnings({ ...base, orientation: '0,1,2' })).toEqual(['UPRIGHT_LYING'])
    expect(ruleWarnings({ ...base, orientation: 'LWH,HWL' })).toEqual(['UPRIGHT_LYING'])
  })
  test('not stackable but a top load or more than one layer', () => {
    expect(ruleWarnings({ ...base, stackable: false })).toEqual(['TOP_LOAD_NOT_STACKABLE', 'LAYERS_NOT_STACKABLE'])
    expect(ruleWarnings({ ...base, stackable: false, maxTopLoadKg: 0, maxLayers: 1 })).toEqual([])
  })
  test('stackable but σ or top load of 0 (empty is unknown, not 0)', () => {
    expect(ruleWarnings({ ...base, topLoadCapacityKgM2: 0 })).toEqual(['ZERO_TOP_LOAD'])
    expect(ruleWarnings({ ...base, maxTopLoadKg: 0 })).toEqual(['ZERO_TOP_LOAD'])
    expect(ruleWarnings({ ...base, maxTopLoadKg: undefined, topLoadCapacityKgM2: undefined })).toEqual([])
  })
})
