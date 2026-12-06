import { expect, test } from 'vitest'
import { packageFormDefaults, packageInputOf, type PackageFormValues } from './package-form-schema'
import type { CargoPackage } from './packages-api'

/** Bộ giải tôn trọng `stackable=false` (không cho gì đè lên): kiện mới mặc định `true` (trung tính), kiện đã lưu giữ giá trị của nó. */
const saved = (stackable: boolean | null) => ({ stackable, deliveryRequirementId: '7', handlingClass: 'STANDARD' }) as unknown as CargoPackage

test('a new package is stackable by default and the payload always carries it', () => {
  const values = packageFormDefaults(undefined) as PackageFormValues
  expect(values.stackable).toBe(true)
  expect(packageInputOf({ ...values, packageCode: 'PK', packageName: 'A', destination: 'B', note: '', orientation: '', packingGroup: '' }, { isEditing: false, hasPackageType: false }).stackable).toBe(true)
})

test('an edited package keeps what was saved; nothing saved (null) is neutral, not "nothing on top"', () => {
  expect(packageFormDefaults(saved(false)).stackable).toBe(false)
  expect(packageFormDefaults(saved(true)).stackable).toBe(true)
  expect(packageFormDefaults(saved(null)).stackable).toBe(true)
})
