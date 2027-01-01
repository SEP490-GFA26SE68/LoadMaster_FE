import { expect, test } from 'vitest'
import { createTranslator } from '@/lib/i18n'
import { PACKAGING_KINDS } from '@/types/packaging-kind'
import { createPackageSchema, packageFormDefaults } from './package-form-schema'
const schema = createPackageSchema(createTranslator('vi'))
const valid = { ...packageFormDefaults(undefined), packageCode: 'BOX-1', deliveryRequirementId: '7',
  lengthCm: 10, widthCm: 20, heightCm: 30, weightKg: 1, destination: 'Test' }
test.each([
  ['packageCode', 'X'.repeat(101)], ['packageName', 'X'.repeat(151)],
  ['quantity', 0], ['quantity', 1.5], ['quantity', 1001], ['lengthCm', -1], ['widthCm', 0],
  ['heightCm', undefined], ['weightKg', 0], ['weightKg', 1.001], ['destination', ' '],
  ['maxTopLoadKg', -1], ['maxTopLoadKg', 0.001], ['maxTopLoadKg', Number.NaN],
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
test('empty customer package code is allowed; the system allocates the scan code', () => {
  expect(schema.safeParse({ ...valid, packageCode: '' }).success).toBe(true)
})

test('requirement is mandatory on create, optional on edit with an existing package', () => {
  expect(schema.safeParse({ ...valid, deliveryRequirementId: '' }).success).toBe(false)
  expect(createPackageSchema(createTranslator('vi'), true).safeParse({ ...valid, deliveryRequirementId: '' }).success).toBe(true)
})

test('scientific notation cannot bypass decimal precision validation', () => {
  expect(schema.safeParse({ ...valid, weightKg: 1e-7 }).success).toBe(false)
  expect(schema.safeParse({ ...valid, weightKg: 0.01, maxTopLoadKg: 0.01 }).success).toBe(true)
})

test.each([['lengthCm', 1500.01], ['weightKg', 20000.01], ['maxTopLoadKg', 50000.01]])('Backend upper bound for %s is enforced', (field, value) => {
  expect(schema.safeParse({ ...valid, [field]: value }).success).toBe(false)
})

test('the form only holds rules it shows: nothing hidden can block saving', () => {
  const rules = Object.keys(packageFormDefaults(undefined)).filter((key) => !['deliveryRequirementId', 'packageCode', 'packageName', 'quantity',
    'packageTypeId', 'lengthCm', 'widthCm', 'heightCm', 'weightKg', 'handlingClass', 'packagingKind', 'destination', 'note'].includes(key))
  expect(rules).toEqual(['orientation', 'uprightOnly', 'fragile', 'maxTopLoadKg'])
})

test('packaging starts as not declared, takes the six kinds the server knows and nothing else', () => {
  expect(packageFormDefaults(undefined).packagingKind).toBeNull()
  for (const packagingKind of [null, ...PACKAGING_KINDS]) {
    expect(schema.safeParse({ ...valid, packagingKind }).success).toBe(true)
  }
  for (const packagingKind of ['BARREL', '', 'pallet']) {
    const parsed = schema.safeParse({ ...valid, packagingKind })
    expect(parsed.success).toBe(false)
    if (!parsed.success) expect(parsed.error.issues.map((issue) => issue.path[0])).toEqual(['packagingKind'])
  }
})
