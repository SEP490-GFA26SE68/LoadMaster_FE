import { beforeEach, describe, expect, test } from 'vitest'

import { createMockWarehouse, resetMockWarehouses } from './db-company-warehouses'
import {
  assignMockWarehouseStaff,
  createMockRegionalUser,
  listMockWarehouseStaff,
  resetMockRegionalUsers,
} from './db-regional-staff'

describe('regional users and warehouse staff assignment', () => {
  beforeEach(() => {
    resetMockWarehouses()
    resetMockRegionalUsers()
  })

  test('assigns warehouse worker to warehouse in same company and same region', async () => {
    const wh = await createMockWarehouse({
      companyId: 'COMP-A',
      name: 'Kho Nha Trang',
      province: 'Khánh Hòa',
      ward: 'Phường Nha Trang',
      address: '12 Trần Phú',
      region: 'II',
      effectiveFrom: '2026-01-01',
    })
    const worker = await createMockRegionalUser({
      companyId: 'COMP-A',
      fullName: 'Nguyen Van Kho',
      role: 'warehouse',
      region: 'II',
      active: true,
    })

    await assignMockWarehouseStaff(wh.id, worker.id)
    const staff = await listMockWarehouseStaff(wh.id)
    expect(staff.map((s) => s.id)).toEqual([worker.id])
  })

  test('rejects assignment when worker is in different region or different company', async () => {
    const wh = await createMockWarehouse({
      companyId: 'COMP-A',
      name: 'Kho Nha Trang',
      province: 'Khánh Hòa',
      ward: 'Phường Nha Trang',
      address: '12 Trần Phú',
      region: 'II',
      effectiveFrom: '2026-01-01',
    })
    const wrongRegion = await createMockRegionalUser({
      companyId: 'COMP-A',
      fullName: 'Kho Vung I',
      role: 'warehouse',
      region: 'I',
      active: true,
    })
    const wrongCompany = await createMockRegionalUser({
      companyId: 'COMP-B',
      fullName: 'Kho Cong Ty B',
      role: 'warehouse',
      region: 'II',
      active: true,
    })

    await expect(assignMockWarehouseStaff(wh.id, wrongRegion.id)).rejects.toThrow(/region|vùng/i)
    await expect(assignMockWarehouseStaff(wh.id, wrongCompany.id)).rejects.toThrow(/company|công ty/i)
    expect(await listMockWarehouseStaff(wh.id)).toHaveLength(0)
  })
})
