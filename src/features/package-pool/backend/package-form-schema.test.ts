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
  ['packageCode', 'X'.repeat(101)], ['packageName', 'X'.repeat(151)],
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

test('empty customer package code is allowed; the system allocates the scan code', () => {
  expect(schema.safeParse({ ...valid, packageCode: '' }).success).toBe(true)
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

import { packageInputOf, type PackageFormValues } from './package-form-schema'
import type { CargoPackage } from './packages-api'

/* Nullable defaults preserve fallback; explicit false still forbids stacking. */
const saved = (stackable: boolean | null) => ({ stackable, deliveryRequirementId: '7', handlingClass: 'STANDARD' }) as unknown as CargoPackage

test('a new package is unset by default and the payload preserves it', () => {
  const values = packageFormDefaults(undefined) as PackageFormValues
  expect(values.stackable).toBe(null)
  expect(packageInputOf({ ...values, packageCode: 'PK', packageName: 'A', destination: 'B', note: '', orientation: '', packingGroup: '' }, { isEditing: false, hasPackageType: false }).stackable).toBe(null)
})

test('an edited package keeps what was saved; nothing saved (null) is unset, not "nothing on top"', () => {
  expect(packageFormDefaults(saved(false)).stackable).toBe(false)
  expect(packageFormDefaults(saved(true)).stackable).toBe(true)
  expect(packageFormDefaults(saved(null)).stackable).toBe(null)
})

test.each([['lengthCm', 1500.01], ['weightKg', 20000.01], ['maxTopLoadKg', 50000.01], ['topLoadCapacityKgM2', 50000.01], ['maxLayers', 21]])('Backend upper bound for %s is enforced', (field, value) => {
  expect(schema.safeParse({ ...valid, [field]: value }).success).toBe(false)
})

test.each([
  ['priority', 6, 'Nhập số nguyên từ 0 đến 5.'],
  ['maxLayers', 21, 'Nhập số nguyên từ 1 đến 20.'],
  ['minSupportRatio', 1.5, 'Nhập số từ 0 đến 1.'],
  ['maxTopLoadKg', 50001, 'Nhập số từ 0 đến 50.000.'],
])('%s = %s says its allowed range', (field, value, message) => {
  const parsed = schema.safeParse({ ...valid, [field]: value })
  expect(parsed.error?.issues.find((issue) => issue.path[0] === field)?.message).toBe(message)
})
