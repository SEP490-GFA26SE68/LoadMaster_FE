import { expect, test } from 'vitest'
import { PACKAGING_KINDS, type PackagingKind } from '@/types/packaging-kind'
import { createMockDb, packagingByInstance, type Package, type PackageInput } from '@/lib/mock-db'

const MAIN_TRIP = 'TRIP-2026-0914'
const box: PackageInput = {
  lengthCm: 60, widthCm: 40, heightCm: 40, weightKg: 18, handlingClass: 'STANDARD', destination: 'KCN Hoà Khánh, Đà Nẵng',
}
const UNKNOWN = 'STEEL_DRUM' as unknown as PackagingKind

/** Kho có phiên điều phối viên Long Bình — người thêm và sửa kiện của công ty. */
async function dispatcher() {
  const db = createMockDb()
  await db.restoreSession('US-0001')
  return db
}

/** Bao bì của các kiện có mã bên gửi bắt đầu bằng `prefix`, theo thứ tự mã của kho. */
const packagingOf = (packages: readonly Package[], prefix: string) =>
  packages.filter((pkg) => pkg.packageCode.startsWith(prefix)).sort((a, b) => a.id.localeCompare(b.id)).map((pkg) => pkg.packagingKind)

test('bao bì của kiện được lưu và đọc lại; để trống thì kiện không có trường đó', async () => {
  const db = await dispatcher()
  const crate = await db.createPackage({ ...box, packagingKind: 'WOOD_CRATE' })
  const plain = await db.createPackage(box)

  expect((await db.getPackage(crate.id)).packagingKind).toBe('WOOD_CRATE')
  expect(await db.getPackage(plain.id)).not.toHaveProperty('packagingKind')
})

test('bao bì lạ bị từ chối: tạo nhiều kiện thì không kiện nào được ghi, sửa thì giữ nguyên giá trị cũ', async () => {
  const db = await dispatcher()
  const before = await db.listPackages()

  await expect(db.createPackages([{ ...box, packagingKind: 'PALLET' }, { ...box, packagingKind: UNKNOWN }]))
    .rejects.toMatchObject({ code: 'PACKAGE_INVALID', params: { field: 'packagingKind' } })
  expect(await db.listPackages()).toHaveLength(before.length)

  await expect(db.updatePackage('PK-0059', { packagingKind: UNKNOWN }))
    .rejects.toMatchObject({ code: 'PACKAGE_INVALID', params: { field: 'packagingKind' } })
  expect((await db.getPackage('PK-0059')).packagingKind).toBe('WOOD_CRATE')
})

test('sửa trường khác giữ bao bì đã khai; sửa sang loại khác thì đổi; null là bỏ khai', async () => {
  const db = await dispatcher()
  const { id } = await db.createPackage({ ...box, packagingKind: 'WOOD_CRATE' })

  expect((await db.updatePackage(id, { weightKg: 21 })).packagingKind).toBe('WOOD_CRATE')
  expect((await db.updatePackage(id, { packagingKind: 'PALLET' })).packagingKind).toBe('PALLET')
  expect(await db.updatePackage(id, { packagingKind: null })).not.toHaveProperty('packagingKind')
  expect(await db.getPackage(id)).not.toHaveProperty('packagingKind')
})

test('dữ liệu mẫu có đủ sáu loại bao bì theo từng đợt nhập, và một đợt chưa khai', async () => {
  const packages = (await (await dispatcher()).listPackages()).filter((pkg) => pkg.source === 'IMPORT')
  const five = (kind: PackagingKind | undefined) => [kind, kind, kind, kind, kind]

  expect(packagingOf(packages, 'HK-DNG-2609')).toEqual(five('CARTON_5PLY'))
  expect(packagingOf(packages, 'PB-HUE-2609')).toEqual(five('CARTON_3PLY'))
  expect(packagingOf(packages, 'BV-VIN-2609')).toEqual(five('WOOD_CRATE'))
  expect(packagingOf(packages, 'TL-HNI-2609')).toEqual(five('CARTON_5PLY'))
  expect(packagingOf(packages, 'TN-CTH-2609')).toEqual(five('FOAM_BOX'))
  expect(packagingOf(packages, 'AM-BHA-2609')).toEqual(five(undefined))
  expect(packagingOf(packages, 'SD-KHA-2609')).toEqual(five('SOFT_BAG'))
  expect(packagingOf(packages, 'PT-QNH-2609')).toEqual(five('PALLET'))
  expect(new Set(packages.flatMap((pkg) => pkg.packagingKind ?? []))).toEqual(new Set(PACKAGING_KINDS))
})

test('nhãn của chuyến mang bao bì của từng kiện; dòng hàng chưa khai thì nhãn không có trường đó', async () => {
  const labels = await createMockDb().listTripLabels(MAIN_TRIP)
  const kindsOf = (packageId: string) => new Set(labels.filter((label) => label.packageId === packageId).map((label) => label.packagingKind))

  expect(kindsOf('PKG-001')).toEqual(new Set([undefined]))
  expect(kindsOf('PKG-002')).toEqual(new Set(['CARTON_3PLY']))
  expect(kindsOf('PKG-003')).toEqual(new Set(['CARTON_5PLY']))
  expect(kindsOf('PKG-004')).toEqual(new Set([undefined]))
  expect(kindsOf('PKG-005')).toEqual(new Set(['CARTON_3PLY']))
  expect(kindsOf('PKG-006')).toEqual(new Set(['WOOD_CRATE']))
  expect(labels.find((label) => label.packageId === 'PKG-001')).not.toHaveProperty('packagingKind')
})

test('bản đồ bao bì theo instance là object thường, chỉ gồm kiện đã khai', () => {
  expect(packagingByInstance([
    { packageInstanceId: 'PKG-001-01' },
    { packageInstanceId: 'PKG-006-01', packagingKind: 'WOOD_CRATE' },
    { packageInstanceId: 'PKG-006-02', packagingKind: 'PALLET' },
  ])).toStrictEqual({ 'PKG-006-01': 'WOOD_CRATE', 'PKG-006-02': 'PALLET' })
})

test('bao bì không nằm trong dòng kiện của chuyến hay trong revision, nên không vào request tối ưu', async () => {
  const db = createMockDb()
  const trips = await db.listTrips()
  const revisions = (await Promise.all(trips.map((trip) => db.listRevisions(trip.id)))).flat()

  expect(revisions.length).toBeGreaterThan(0)
  expect(JSON.stringify(trips)).not.toContain('packagingKind')
  expect(JSON.stringify(revisions)).not.toContain('packagingKind')
})
