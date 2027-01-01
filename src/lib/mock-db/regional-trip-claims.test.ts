import { beforeEach, describe, expect, test } from 'vitest'

import { createMockWarehouse, resetMockWarehouses } from './db-company-warehouses'
import { assignMockWarehouseStaff, createMockRegionalUser, resetMockRegionalUsers } from './db-regional-staff'
import { createMockRegionalTrip, getMockRegionalTrip, resetMockRegionalOperations } from './db-regional-operations'
import {
  approveMockTripClaim,
  claimMockTrip,
  completeMockDriverTrip,
  completeMockWarehouseLoading,
  listMockOpenTripsForDriver,
  optimizeMockRegionalTrip,
  resetMockTripClaims,
} from './db-trip-claims'

describe('regional optimization, warehouse loading, and destination-warehouse trip claims', () => {
  beforeEach(() => {
    resetMockWarehouses()
    resetMockRegionalUsers()
    resetMockRegionalOperations()
    resetMockTripClaims()
  })

  test('enforces region on optimize & warehouse loading, and blocks open trip claims until driver completes current trip', async () => {
    const whI = await createMockWarehouse({
      companyId: 'COMP-A',
      name: 'Kho Hà Nội',
      province: 'Hà Nội',
      ward: 'Phường Hoàn Kiếm',
      address: '1 Đinh Tiên Hoàng',
      region: 'I',
      effectiveFrom: '2026-01-01',
    })
    const whII = await createMockWarehouse({
      companyId: 'COMP-A',
      name: 'Kho Nha Trang',
      province: 'Khánh Hòa',
      ward: 'Phường Nha Trang',
      address: '12 Trần Phú',
      region: 'II',
      effectiveFrom: '2026-01-01',
    })

    const dispI = await createMockRegionalUser({ companyId: 'COMP-A', fullName: 'Disp I', role: 'dispatcher', region: 'I', active: true })
    const dispII = await createMockRegionalUser({ companyId: 'COMP-A', fullName: 'Disp II', role: 'dispatcher', region: 'II', active: true })
    const whWorkerI = await createMockRegionalUser({ companyId: 'COMP-A', fullName: 'Kho I', role: 'warehouse', region: 'I', active: true })
    const driver = await createMockRegionalUser({ companyId: 'COMP-A', fullName: 'Tai Xe', role: 'driver', region: 'I', active: true })

    await assignMockWarehouseStaff(whI.id, whWorkerI.id)

    // Chuyến về có thể được tạo trước chuyến đi.
    await expect(createMockRegionalTrip({
      actorId: dispII.id, destinationWarehouseId: whI.id, driverId: driver.id,
    })).rejects.toThrow(/region/i)
    const openTripII = await createMockRegionalTrip({
      actorId: dispII.id,
      destinationWarehouseId: whI.id,
      status: 'OPEN',
    })
    const currentTrip = await createMockRegionalTrip({
      actorId: dispI.id,
      destinationWarehouseId: whII.id,
      driverId: driver.id,
      status: 'PLANNED',
    })

    const openTripI = await createMockRegionalTrip({
      actorId: dispI.id,
      destinationWarehouseId: whI.id,
      status: 'OPEN',
    })

    // Task 4: khác vùng bị chặn tối ưu
    await expect(optimizeMockRegionalTrip(dispII.id, currentTrip.id)).rejects.toThrow(/region|vùng/i)
    await optimizeMockRegionalTrip(dispI.id, currentTrip.id)
    expect(getMockRegionalTrip(currentTrip.id)?.loadOptimized).toBe(true)

    await completeMockWarehouseLoading(whWorkerI.id, currentTrip.id, whI.id)
    expect(getMockRegionalTrip(currentTrip.id)?.status).toBe('LOADED')

    // Không lộ chuyến chưa đủ điều kiện. Kho đích khác vùng làm việc của tài xế.
    expect(await listMockOpenTripsForDriver(driver.id)).toEqual([])
    await expect(claimMockTrip(driver.id, openTripII.id)).rejects.toThrow(/complet|hoàn thành/i)

    await completeMockDriverTrip(driver.id, currentTrip.id)
    const other = await createMockRegionalUser({ companyId: 'COMP-A', fullName: 'Driver II', role: 'driver', region: 'II', active: true })
    const taken = await createMockRegionalTrip({
      actorId: dispII.id, destinationWarehouseId: whI.id, status: 'OPEN', driverId: other.id,
    })
    const afterComplete = await listMockOpenTripsForDriver(driver.id)
    expect(afterComplete).toEqual([{ trip: openTripII, claimable: true, disabled: false, reason: null }])
    await expect(claimMockTrip(driver.id, taken.id)).rejects.toThrow(/available/)
    await expect(claimMockTrip(driver.id, openTripI.id)).rejects.toThrow(/region|vùng/i)
    const backup = await createMockRegionalTrip({
      actorId: dispII.id, destinationWarehouseId: whI.id, status: 'OPEN',
    })
    const alternate = await claimMockTrip(driver.id, backup.id)
    const claim = await claimMockTrip(driver.id, openTripII.id)

    await expect(approveMockTripClaim(dispI.id, openTripII.id, claim.id)).rejects.toThrow(/region|vùng/i)
    await approveMockTripClaim(dispII.id, openTripII.id, claim.id)
    expect(getMockRegionalTrip(openTripII.id)?.driverId).toBe(driver.id)
    await expect(approveMockTripClaim(dispII.id, backup.id, alternate.id)).rejects.toThrow(/unfinished/i)
    expect(getMockRegionalTrip(backup.id)?.driverId).toBeNull()
    await expect(createMockRegionalTrip({
      actorId: dispII.id, destinationWarehouseId: whI.id, driverId: driver.id,
    })).rejects.toThrow(/unfinished/i)
    expect(await listMockOpenTripsForDriver(driver.id)).toEqual([])
    await completeMockDriverTrip(driver.id, openTripII.id)
    const backHome = await listMockOpenTripsForDriver(driver.id)
    expect(backHome.map(item => item.trip.id)).toEqual([openTripI.id])
  })
})
