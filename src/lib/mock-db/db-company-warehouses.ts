import type { Region } from './region-model'

export type MockCompanyWarehouse = {
  readonly id: string
  readonly companyId: string
  readonly name: string
  readonly province: string
  readonly ward: string
  readonly address: string
  readonly region: Region
  readonly effectiveFrom: string
}

export type CreateMockWarehouseInput = Omit<MockCompanyWarehouse, 'id'>

let nextId = 1
let warehouses: MockCompanyWarehouse[] = []

export function resetMockWarehouses(): void {
  nextId = 1
  warehouses = []
}

export async function createMockWarehouse(input: CreateMockWarehouseInput): Promise<MockCompanyWarehouse> {
  const created: MockCompanyWarehouse = {
    ...input,
    id: `WH-${nextId++}`,
  }
  warehouses.push(created)
  return created
}

export async function listMockWarehouses(companyId: string): Promise<MockCompanyWarehouse[]> {
  return warehouses.filter((w) => w.companyId === companyId)
}

export async function getMockWarehouse(companyId: string, warehouseId: string): Promise<MockCompanyWarehouse | null> {
  return warehouses.find((w) => w.companyId === companyId && w.id === warehouseId) ?? null
}
