import { listMockWarehouses } from './db-company-warehouses'
import type { Region } from './region-model'

export type RegionalRole = 'manager' | 'dispatcher' | 'warehouse' | 'driver'

export type MockRegionalUser = {
  readonly id: string
  readonly companyId: string
  readonly fullName: string
  readonly role: RegionalRole
  readonly region: Region
  readonly active: boolean
}

let nextUserId = 1
let users: MockRegionalUser[] = []
let warehouseStaff: Map<string, Set<string>> = new Map()

export function resetMockRegionalUsers(): void {
  nextUserId = 1
  users = []
  warehouseStaff = new Map()
}

export async function createMockRegionalUser(input: Omit<MockRegionalUser, 'id'>): Promise<MockRegionalUser> {
  const user: MockRegionalUser = { ...input, id: `USR-${nextUserId++}` }
  users.push(user)
  return user
}

export function getMockRegionalUser(userId: string): MockRegionalUser | null {
  return users.find((u) => u.id === userId) ?? null
}

export function isWorkerAssignedToWarehouse(warehouseId: string, userId: string): boolean {
  return warehouseStaff.get(warehouseId)?.has(userId) ?? false
}

export async function assignMockWarehouseStaff(warehouseId: string, userId: string): Promise<void> {
  const user = getMockRegionalUser(userId)
  if (!user) throw new Error('User not found')

  const companyWarehouses = await listMockWarehouses(user.companyId)
  const warehouse = companyWarehouses.find((w) => w.id === warehouseId)
  if (!warehouse) {
    throw new Error('Warehouse does not belong to the same company')
  }
  if (user.role !== 'warehouse' || !user.active) {
    throw new Error('Only active warehouse workers can be assigned')
  }
  if (user.region !== warehouse.region) {
    throw new Error(`Region mismatch: worker is ${user.region} but warehouse is ${warehouse.region}`)
  }

  const assigned = warehouseStaff.get(warehouseId) ?? new Set<string>()
  assigned.add(userId)
  warehouseStaff.set(warehouseId, assigned)
}

export async function listMockWarehouseStaff(warehouseId: string): Promise<MockRegionalUser[]> {
  const ids = warehouseStaff.get(warehouseId)
  if (!ids) return []
  return users.filter((u) => ids.has(u.id))
}
