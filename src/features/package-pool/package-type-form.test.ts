import { expect, test } from 'vitest'
import type { PackageType } from '@/lib/mock-db'
import {
  EMPTY_PACKAGE_TYPE, packageTypeFormSchema, toPackageTypeForm, toPackageTypeInput, uprightOrientations, type PackageTypeFormInput,
} from './package-type-form'

const VALID: PackageTypeFormInput = {
  ...EMPTY_PACKAGE_TYPE,
  name: '  Thùng nước mắm 12 chai ',
  lengthCm: 40,
  widthCm: 30,
  heightCm: 28,
  weightKg: 15,
  allowedOrientations: ['WLH', 'LWH'],
  maxTopLoadKg: 45,
}

function codes(input: PackageTypeFormInput) {
  const result = packageTypeFormSchema.safeParse(input)
  return result.success ? [] : result.error.issues.map((issue) => `${issue.path.join('.')}:${issue.message}`)
}

test('an empty form reports codes of the Spec package schema, not sentences', () => {
  expect(codes(EMPTY_PACKAGE_TYPE)).toStrictEqual([
    'name:packageType.name.required',
    'lengthCm:common.number.invalid',
    'widthCm:common.number.invalid',
    'heightCm:common.number.invalid',
    'weightKg:common.number.invalid',
  ])
})

test('the store input keeps Spec orientation order; a blank top load means no limit', () => {
  const stored = (input: PackageTypeFormInput) => toPackageTypeInput(packageTypeFormSchema.parse(input))
  expect(stored(VALID)).toStrictEqual({
    name: 'Thùng nước mắm 12 chai', lengthCm: 40, widthCm: 30, heightCm: 28, weightKg: 15, allowedOrientations: ['LWH', 'WLH'],
    keepUpright: true, fragilityLevel: 'NONE', stackable: true, maxTopLoadKg: 45,
  })
  expect(stored({ ...VALID, maxTopLoadKg: Number.NaN })).toMatchObject({ fragilityLevel: 'NONE', stackable: true, maxTopLoadKg: 50_000 })
})

test('zero or a fragile type means nothing goes on top; a negative top load is refused', () => {
  const stored = (input: PackageTypeFormInput) => toPackageTypeInput(packageTypeFormSchema.parse(input))
  expect(stored({ ...VALID, maxTopLoadKg: 0 })).toMatchObject({ fragilityLevel: 'NONE', stackable: false, maxTopLoadKg: 0 })
  expect(stored({ ...VALID, fragile: true })).toMatchObject({ fragilityLevel: 'HIGH', stackable: false, maxTopLoadKg: 0 })
  expect(codes({ ...VALID, maxTopLoadKg: -1 })).toStrictEqual(['maxTopLoadKg:package.maxTopLoadKg.nonNegative'])
  expect(codes({ ...VALID, allowedOrientations: [] })).toStrictEqual(['allowedOrientations:package.allowedOrientations.empty'])
})

test('editing a type shows no limit as a blank box and keeps the layer count the form no longer asks for', () => {
  const type: PackageType = {
    ...toPackageTypeInput(packageTypeFormSchema.parse({ ...VALID, maxTopLoadKg: Number.NaN })), maxStackCount: 4,
    id: 'PT-001', companyId: 'LOG-001', createdAt: '2026-09-01T00:00:00.000Z', maxStackWeightKg: 50_000, rotationAllowed: true, fragile: false,
  }
  const form = toPackageTypeForm(type)
  expect(form).toMatchObject({ fragile: false, maxTopLoadKg: Number.NaN })
  expect(toPackageTypeInput(packageTypeFormSchema.parse(form), type)).toMatchObject({ maxTopLoadKg: 50_000, maxStackCount: 4 })
})

test('keeping a package upright leaves only the two upright orientations', () => {
  expect(uprightOrientations(['LWH', 'LHW', 'WLH', 'HWL'])).toStrictEqual(['LWH', 'WLH'])
})
