import { expect, test } from 'vitest'
import { fetchDriverTrip } from '@/features/driver/driver-api'
import { buildOptimizationRequest, DEFAULT_SETUP } from '@/features/optimization/optimization-request'
import { adaptResult } from '@/features/viewer3d/scene-input'
import { fetchPlanSource } from '@/features/viewer3d/viewer-api'
import { fetchWarehouseTrip } from '@/features/warehouse/warehouse-api'
import { createMockDb, getMockDb, type PackageInput } from '@/lib/mock-db'
import { runMockCandidates } from '@/services/optimization/mock-candidates'

const TRIP_ID = 'TRIP-2026-0914'

/** Loại bao bì các kiện của một dòng hàng mang vào khung 3D, qua đúng đường dựng cảnh của app. */
async function packagingOf(packageId: string) {
  const { trip, revision, packaging } = await fetchPlanSource(TRIP_ID)
  const { placements } = adaptResult({ trip, revision: revision!, packaging })
  return new Set(placements.filter((placement) => placement.packageId === packageId).map((placement) => placement.packaging))
}

test('Planner, kho và tài xế của kho mẫu đọc cùng một bản đồ bao bì, ghép lúc đọc phương án', async () => {
  const { packaging } = await fetchPlanSource(TRIP_ID)
  expect(packaging).toMatchObject({ 'PKG-006-01': 'WOOD_CRATE', 'PKG-002-01': 'CARTON_3PLY' })
  // Dòng chưa khai bao bì không có trong bản đồ
  expect(Object.keys(packaging).some((id) => id.startsWith('PKG-001-') || id.startsWith('PKG-004-'))).toBe(false)

  expect((await fetchWarehouseTrip(TRIP_ID)).packaging).toStrictEqual(packaging)

  const db = getMockDb()
  const { driverId } = await db.getTrip(TRIP_ID)
  await db.restoreSession(driverId!)
  expect((await fetchDriverTrip(TRIP_ID)).packaging).toStrictEqual(packaging)
})

test('khung 3D nhận đúng loại bao bì đã khai; kiện chưa khai không mang loại nào nên vẽ mặt trơn', async () => {
  expect(await packagingOf('PKG-006')).toEqual(new Set(['WOOD_CRATE']))
  expect(await packagingOf('PKG-002')).toEqual(new Set(['CARTON_3PLY']))
  expect(await packagingOf('PKG-001')).toEqual(new Set([undefined]))
})

test('khai hay không khai bao bì thì request, mã job và kết quả tối ưu của kho mẫu giống hệt nhau', async () => {
  const box: PackageInput = {
    packageCode: 'BAO-BI-01', lengthCm: 60, widthCm: 40, heightCm: 40, weightKg: 18, handlingClass: 'STANDARD', destination: 'Biên Hoà',
  }
  const run = async (input: PackageInput) => {
    const db = createMockDb()
    const { id } = await db.createPackage(input)
    const trip = await db.addTripPackages('TRIP-014', [id], { stopId: 'STOP-01' }, { overrideReason: 'Khách gom chung một chuyến' })
    const request = buildOptimizationRequest(trip, await db.getVehicle(trip.vehicleId), DEFAULT_SETUP)
    return { stored: await db.getPackage(id), request, run: runMockCandidates(request, { clock: () => 0 }) }
  }
  const declared = await run({ ...box, packagingKind: 'WOOD_CRATE' })
  const plain = await run(box)

  expect(declared.stored.packagingKind).toBe('WOOD_CRATE')
  expect(declared.request.packages.some((line) => line.weightKg === 18 && line.lengthCm === 60)).toBe(true)
  expect(declared.request).toStrictEqual(plain.request)
  expect(declared.run).toStrictEqual(plain.run)
})
