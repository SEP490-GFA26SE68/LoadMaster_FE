import { expect, test } from 'vitest'
import { createTranslator } from '@/lib/i18n'
import { createPackageSchema, packageFormDefaults } from './package-form-schema'
const schema = createPackageSchema(createTranslator('vi'))
const valid = { ...packageFormDefaults(undefined), packageCode: 'BOX-1', deliveryRequirementId: '7',
  lengthCm: 10, widthCm: 20, heightCm: 30, weightKg: 1, destination: 'Test' }
for (const field of ['fragilityLevel', 'priority'] as const) {
  test.each([-1, 0.5, 6, 2222, Number.NaN, Infinity])(`${field}: rejects invalid %s`, (value) => {
    const parsed = schema.safeParse({ ...valid, [field]: value })
    expect(parsed.success).toBe(false)
    if (!parsed.success) expect(parsed.error.issues.some((issue) => issue.path[0] === field)).toBe(true)
  })
  test.each([undefined, 0, 1, 2, 3, 4, 5])(`${field}: preserves valid %s`, (value) => {
    expect(schema.parse({ ...valid, [field]: value })[field]).toBe(value)
  })
}
test.each([
  ['packageCode', ''], ['packageCode', 'X'.repeat(101)], ['packageName', 'X'.repeat(151)],
  ['quantity', 0], ['quantity', 1.5], ['quantity', 1001], ['lengthCm', -1], ['widthCm', 0],
  ['heightCm', undefined], ['weightKg', 0], ['weightKg', 1.001], ['destination', ' '],
  ['maxTopLoadKg', -1], ['maxTopLoadKg', 0.001], ['topLoadCapacityKgM2', -1],
  ['maxLayers', 0], ['maxLayers', 1.1], ['minSupportRatio', -0.1], ['minSupportRatio', 1.1],
  ['packingGroup', 'X'.repeat(101)],
])('invalid field %s is identified', (field, value) => {
  const parsed = schema.safeParse({ ...valid, [field]: value })
  expect(parsed.success).toBe(false)
  if (!parsed.success) expect(parsed.error.issues.some((issue) => issue.path[0] === field)).toBe(true)
})
test('batch suffix uses the same minimum three digits as Backend', () => {
  expect(schema.safeParse({ ...valid, quantity: 2, packageCode: 'X'.repeat(97) }).success).toBe(false)
  expect(schema.safeParse({ ...valid, quantity: 2, packageCode: 'X'.repeat(96) }).success).toBe(true)
  expect(schema.safeParse({ ...valid, quantity: 1000, packageCode: 'X'.repeat(96) }).success).toBe(false)
  expect(schema.safeParse({ ...valid, quantity: 1, packageCode: 'X'.repeat(100) }).success).toBe(true)
})

test.each(['0,2', ' LWH, WLH ', '', '0,1,2,3,4,5'])('preserves valid orientation %s', (orientation) => {
  expect(schema.safeParse({ ...valid, orientation }).success).toBe(true)
})
test.each(['9', 'LWH,2', '0,', '[]', 'upright'])('rejects invalid orientation %s', (orientation) => {
  expect(schema.safeParse({ ...valid, orientation }).success).toBe(false)
})
test('support precision matches the database without silently rounding', () => {
  expect(schema.safeParse({ ...valid, minSupportRatio: 0.1234 }).success).toBe(true)
  expect(schema.safeParse({ ...valid, minSupportRatio: 0.12345 }).success).toBe(false)
})

test('requirement is mandatory on create, optional on edit with an existing package', () => {
  expect(schema.safeParse({ ...valid, deliveryRequirementId: '' }).success).toBe(false)
  expect(createPackageSchema(createTranslator('vi'), true).safeParse({ ...valid, deliveryRequirementId: '' }).success).toBe(true)
})

test('scientific notation cannot bypass decimal precision validation', () => {
  expect(schema.safeParse({ ...valid, weightKg: 1e-7 }).success).toBe(false)
  expect(schema.safeParse({ ...valid, minSupportRatio: 1e-14 }).success).toBe(false)
  expect(schema.safeParse({ ...valid, weightKg: 0.01, minSupportRatio: 0.0001 }).success).toBe(true)
})
