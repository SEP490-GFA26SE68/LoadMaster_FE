import { beforeEach, describe, expect, test } from 'vitest'

import { createMockWarehouse, listMockWarehouses, resetMockWarehouses } from './db-company-warehouses'

describe('mock company warehouses with region', () => {
  beforeEach(() => {
    resetMockWarehouses()
  })

  test('creates warehouse with looked-up region and isolates by companyId', async () => {
    const wh1 = await createMockWarehouse({
      companyId: 'COMP-A',
      name: 'Kho Nha Trang',
      province: 'Khánh Hòa',
      ward: 'Phường Nha Trang',
      address: '12 Trần Phú',
      region: 'II',
      effectiveFrom: '2026-01-01',
    })

    const wh2 = await createMockWarehouse({
      companyId: 'COMP-B',
      name: 'Kho Hà Nội',
      province: 'Hà Nội',
      ward: 'Phường Hoàn Kiếm',
      address: '1 Đinh Tiên Hoàng',
      region: 'I',
      effectiveFrom: '2026-01-01',
    })

    expect(wh1.region).toBe('II')
    expect(wh2.region).toBe('I')

    const compAWarehouses = await listMockWarehouses('COMP-A')
    expect(compAWarehouses).toHaveLength(1)
    expect(compAWarehouses[0]?.id).toBe(wh1.id)

    const compBWarehouses = await listMockWarehouses('COMP-B')
    expect(compBWarehouses).toHaveLength(1)
    expect(compBWarehouses[0]?.id).toBe(wh2.id)
  })
})
