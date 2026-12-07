import { expect, test } from 'vitest'
import { createTranslator } from '@/lib/i18n'
import { createPackageSchema, packageFormDefaults, packageInputOf, orientationValuesOf, type PackageFormValues } from './package-form-schema'
import type { CargoPackage } from './packages-api'

const schema = createPackageSchema(createTranslator('vi'), true)
const values = () => schema.parse({ ...packageFormDefaults(undefined), packageCode: 'BOX', lengthCm: 10, widthCm: 10,
  heightCm: 10, destination: 'Test', weightKg: 1 })
const input = (v: PackageFormValues, saved?: CargoPackage, dirtyFields = {}) => packageInputOf(v,
  { isEditing: saved !== undefined, hasPackageType: false, editPackage: saved, dirtyFields })
const configured = { orientation: 'LWH', uprightOnly: true, fragilityLevel: 3, stackable: false, maxTopLoadKg: 10,
  topLoadCapacityKgM2: 20, maxLayers: 2, minSupportRatio: 0.75, priority: 4, mustLoad: true, packingGroup: '0001' }
const saved = { ...configured, packageCode: 'BOX', packageName: '', lengthCm: 10, widthCm: 10, heightCm: 10, weightKg: 1, handlingClass: 'STANDARD', destination: 'Test' } as CargoPackage
const fields = Object.keys(configured) as (keyof typeof configured)[]

test('create unset booleans stay null, not false prohibitions', () => {
  expect(input(values())).toMatchObject({ uprightOnly: null, stackable: null, mustLoad: null })
  expect(input(values())).not.toHaveProperty('clearFields')
})
test.each([null, false, true])('nullable boolean %s survives defaults, validation and serialization', value => {
  const current = { ...saved, uprightOnly: value, stackable: value, mustLoad: value }
  const v = schema.parse({ ...values(), ...packageFormDefaults(current) })
  expect(input(v, current)).toMatchObject({ uprightOnly: value, stackable: value, mustLoad: value, clearFields: [] })
})
test.each(fields)('explicitly clearing saved %s requests exactly that field', field => {
  const v = { ...values(), ...configured, [field]: typeof configured[field] === 'string' ? '' : typeof configured[field] === 'boolean' ? null : undefined }
  expect(input(v, saved, { [field]: true }).clearFields).toEqual([field])
  expect(input(v, saved, {}).clearFields).toEqual([])
})
test('zero and false never become clear sentinels', () => {
  const v = { ...values(), ...configured, stackable: false, uprightOnly: false, mustLoad: false,
    maxTopLoadKg: 0, topLoadCapacityKgM2: 0, priority: 0, fragilityLevel: 0, minSupportRatio: 0 }
  expect(input(v, saved, Object.fromEntries(fields.map(f => [f, true])))).toMatchObject({
    clearFields: [], stackable: false, maxTopLoadKg: 0, priority: 0, fragilityLevel: 0, minSupportRatio: 0 })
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
