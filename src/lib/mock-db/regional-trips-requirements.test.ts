import { beforeEach, describe, expect, test } from 'vitest'

import { createMockWarehouse, resetMockWarehouses } from './db-company-warehouses'
import { createMockRegionalUser, resetMockRegionalUsers } from './db-regional-staff'
import {
  assignMockRequirementToTrip,
  createMockRegionalRequirement,
  createMockRegionalTrip,
  getMockRegionalTrip,
  resetMockRegionalOperations,
} from './db-regional-operations'

describe('regional trips and delivery requirements', () => {
  beforeEach(() => {
    resetMockWarehouses()
    resetMockRegionalUsers()
    resetMockRegionalOperations()
  })

  test('dispatcher creates trip and requirement with own region; warehouse cannot create requirement', async () => {
    const destWh = await createMockWarehouse({
      companyId: 'COMP-A',
      name: 'Kho Đích',
      province: 'Khánh Hòa',
      ward: 'Phường Nha Trang',
      address: '12 Trần Phú',
      region: 'II',
      effectiveFrom: '2026-01-01',
    })
    const dispatcher = await createMockRegionalUser({
      companyId: 'COMP-A',
      fullName: 'Dieu Phoi II',
      role: 'dispatcher',
      region: 'II',
      active: true,
    })
    const warehouseWorker = await createMockRegionalUser({
      companyId: 'COMP-A',
      fullName: 'Nhan Vien Kho II',
      role: 'warehouse',
      region: 'II',
      active: true,
    })

    const trip = await createMockRegionalTrip({
      actorId: dispatcher.id,
      destinationWarehouseId: destWh.id,
    })
    const req = await createMockRegionalRequirement({
      actorId: dispatcher.id,
      destinationWarehouseId: destWh.id,
      weightKg: 500,
    })

    expect(trip.region).toBe('II')
    expect(req.region).toBe('II')

    await expect(
      createMockRegionalRequirement({
        actorId: warehouseWorker.id,
        destinationWarehouseId: destWh.id,
        weightKg: 200,
      }),
    ).rejects.toThrow(/dispatcher|permission|quyền/i)

    await assignMockRequirementToTrip(dispatcher.id, req.id, trip.id)
    expect(getMockRegionalTrip(trip.id)?.requirementIds).toEqual([req.id])
  })

  test('rejects assigning requirement from different region or company without partial write', async () => {
    const whII = await createMockWarehouse({
      companyId: 'COMP-A',
      name: 'Kho II',
      province: 'Khánh Hòa',
      ward: 'Phường Nha Trang',
      address: '12 Trần Phú',
      region: 'II',
      effectiveFrom: '2026-01-01',
    })
    const whI = await createMockWarehouse({
      companyId: 'COMP-A',
      name: 'Kho I',
      province: 'Hà Nội',
      ward: 'Phường Hoàn Kiếm',
      address: '1 Đinh Tiên Hoàng',
      region: 'I',
      effectiveFrom: '2026-01-01',
    })
    const dispII = await createMockRegionalUser({
      companyId: 'COMP-A',
      fullName: 'Disp II',
      role: 'dispatcher',
      region: 'II',
      active: true,
    })
    const dispI = await createMockRegionalUser({
      companyId: 'COMP-A',
      fullName: 'Disp I',
      role: 'dispatcher',
      region: 'I',
      active: true,
    })

    const tripII = await createMockRegionalTrip({ actorId: dispII.id, destinationWarehouseId: whII.id })
    const reqI = await createMockRegionalRequirement({ actorId: dispI.id, destinationWarehouseId: whI.id, weightKg: 300 })

    await expect(assignMockRequirementToTrip(dispII.id, reqI.id, tripII.id)).rejects.toThrow(/region|vùng/i)
    expect(getMockRegionalTrip(tripII.id)?.requirementIds).toEqual([])
  })
})
