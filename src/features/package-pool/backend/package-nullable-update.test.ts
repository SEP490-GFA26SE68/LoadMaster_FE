import { expect, test } from 'vitest'
import { createTranslator } from '@/lib/i18n'
import { createPackageSchema, packageFormDefaults, packageInputOf, orientationValuesOf, type PackageFormValues } from './package-form-schema'
import type { CargoPackage } from './packages-api'

const schema = createPackageSchema(createTranslator('vi'), true)
const saved = { orientation: 'LWH', uprightOnly: true, fragilityLevel: 3, stackable: null, maxTopLoadKg: 10,
  packageName: '', lengthCm: 10, widthCm: 10, heightCm: 10, weightKg: 1, handlingClass: 'STANDARD', destination: 'Test' } as CargoPackage
const values = (current?: CargoPackage) => schema.parse({ ...packageFormDefaults(undefined), packageCode: 'BOX', lengthCm: 10, widthCm: 10,
  heightCm: 10, destination: 'Test', weightKg: 1, ...(current ? packageFormDefaults(current) : {}) })
const input = (v: PackageFormValues, current?: CargoPackage, dirtyFields = {}) => packageInputOf(v,
  { isEditing: current !== undefined, hasPackageType: false, editPackage: current, dirtyFields })

test('a new package: fragile is sent as 3 or 0, an empty top load stays empty (no limit)', () => {
  expect(input(values())).toMatchObject({ uprightOnly: null, fragilityLevel: 0, maxTopLoadKg: undefined })
  expect(input({ ...values(), fragile: true, maxTopLoadKg: 0 })).toMatchObject({ fragilityLevel: 3, maxTopLoadKg: 0 })
  expect(input(values())).not.toHaveProperty('clearFields')
})

test('rules the form no longer shows are never sent', () => {
  for (const current of [undefined, saved]) {
    const body = input(values(current), current)
    for (const field of ['topLoadCapacityKgM2', 'maxLayers', 'minSupportRatio', 'packingGroup', 'priority', 'mustLoad', 'stackable']) {
      expect(body).not.toHaveProperty(field)
    }
  }
})

test.each([[null, false], [0, false], [2, false], [3, true], [5, true]])('a saved fragility level of %s reads as fragile %s', (level, fragile) => {
  expect(packageFormDefaults({ ...saved, fragilityLevel: level }).fragile).toBe(fragile)
})

test('editing something else leaves the saved fragility level and top load alone', () => {
  const current = { ...saved, fragilityLevel: 5 }
  expect(input(values(current), current, { note: true })).toMatchObject({ fragilityLevel: undefined, maxTopLoadKg: undefined, clearFields: [] })
  expect(input({ ...values(current), fragile: false }, current, { fragile: true }).fragilityLevel).toBe(0)
})

test.each(['orientation', 'uprightOnly', 'maxTopLoadKg'] as const)('emptying a saved %s asks the server to clear exactly that field', (field) => {
  const v = { ...values(saved), [field]: field === 'orientation' ? '' : field === 'uprightOnly' ? null : undefined }
  expect(input(v, saved, { [field]: true }).clearFields).toEqual([field])
  expect(input(v, saved, {}).clearFields).toEqual([])
})

test('a top load of 0 is a value, not a clear', () => {
  expect(input({ ...values(saved), maxTopLoadKg: 0 }, saved, { maxTopLoadKg: true })).toMatchObject({ clearFields: [], maxTopLoadKg: 0 })
})

/* Kiện cũ lưu "không cho xếp chồng": máy chủ đọc là tải trên 0, và chỉ hết khi `stackable` được xoá. */
test('an old "not stackable" package reads as nothing on top, and a new top load replaces that rule', () => {
  const current = { ...saved, stackable: false, maxTopLoadKg: 40 }
  expect(packageFormDefaults(current).maxTopLoadKg).toBe(0)
  expect(input(values(current), current, { note: true })).toMatchObject({ maxTopLoadKg: undefined, clearFields: [] })
  expect(input({ ...values(current), maxTopLoadKg: 25 }, current, { maxTopLoadKg: true })).toMatchObject({ maxTopLoadKg: 25, clearFields: ['stackable'] })
  expect(input({ ...values(current), maxTopLoadKg: undefined }, current, { maxTopLoadKg: true }).clearFields).toEqual(['maxTopLoadKg', 'stackable'])
})

test('empty all-orientations input stays blank, never a solver array', () => {
  expect(input({ ...values(), orientation: '' }).orientation).toBeUndefined()
  expect(orientationValuesOf('')).toEqual([])
})
test.each([['LWH','0',0],['LHW','1',1],['WLH','2',2],['WHL','3',3],['HLW','4',4],['HWL','5',5]])(
  'symbolic %s and numeric %s select profile ID %s', (symbolic, numeric, id) => {
    expect(orientationValuesOf(String(symbolic))).toEqual([id])
    expect(orientationValuesOf(String(numeric))).toEqual([id])
  })
test('symbolic whitespace/case and duplicates are normalized only for presentation', () => {
  expect(orientationValuesOf(' lwh, wlh, LWH ')).toEqual([0,2])
  expect(schema.parse({ ...values(), orientation: ' lwh, wlh ' }).orientation).toBe(' lwh, wlh ')
})

/* Máy chủ cũ không trả bao bì và từ chối tên ô lạ trong `clearFields`: chưa có giá trị đã lưu thì không gửi gì về bao bì. */
test('packaging not declared (or an older server) sends nothing about packaging', () => {
  expect(input(values())).not.toHaveProperty('packagingKind')
  const body = input(values(saved), saved, { packagingKind: true })
  expect(body).not.toHaveProperty('packagingKind')
  expect(body.clearFields).toEqual([])
})

test('packaging is loaded from the saved package, sent when declared, and cleared by name when emptied', () => {
  const current: CargoPackage = { ...saved, packagingKind: 'WOOD_CRATE' }
  expect(packageFormDefaults(current).packagingKind).toBe('WOOD_CRATE')
  expect(input({ ...values(), packagingKind: 'FOAM_BOX' })).toMatchObject({ packagingKind: 'FOAM_BOX' })
  expect(input({ ...values(current), packagingKind: 'PALLET' }, current, { packagingKind: true })).toMatchObject({ packagingKind: 'PALLET', clearFields: [] })
  const emptied = input({ ...values(current), packagingKind: null }, current, { packagingKind: true })
  expect(emptied.clearFields).toEqual(['packagingKind'])
  expect(emptied).not.toHaveProperty('packagingKind')
})
