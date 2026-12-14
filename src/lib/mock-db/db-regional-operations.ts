import { getMockWarehouse } from './db-company-warehouses'
import { getMockRegionalUser, isWorkerAssignedToWarehouse, type MockRegionalUser } from './db-regional-staff'
import type { Region } from './region-model'

export type RegionalTripStatus = 'OPEN' | 'PLANNED' | 'LOADING' | 'LOADED' | 'IN_TRANSIT' | 'COMPLETED'

export type MockRegionalRequirement = {
  readonly id: string
  readonly companyId: string
  readonly region: Region
  readonly destinationWarehouseId: string
  readonly weightKg: number
  readonly assignedTripId: string | null
}

export type MockRegionalTrip = {
  readonly id: string
  readonly companyId: string
  readonly region: Region
  readonly destinationWarehouseId: string
  readonly driverId: string | null
  readonly status: RegionalTripStatus
  readonly completionOrder: number
  readonly routeOptimized: boolean
  readonly loadOptimized: boolean
  readonly requirementIds: string[]
}

let nextReqId = 1
let nextTripId = 1
let nextCompletionOrder = 1
let requirements: MockRegionalRequirement[] = []
let trips: MockRegionalTrip[] = []

export function resetMockRegionalOperations(): void {
  nextReqId = 1
  nextTripId = 1
  nextCompletionOrder = 1
  requirements = []
  trips = []
}

function requireActor(actorId: string, allowedRole?: MockRegionalUser['role']): MockRegionalUser {
  const actor = getMockRegionalUser(actorId)
  if (!actor) throw new Error('Actor not found')
  if (allowedRole && actor.role !== allowedRole) {
    throw new Error(`Permission denied: requires ${allowedRole}`)
  }
  return actor
}

export async function createMockRegionalRequirement(input: {
  actorId: string
  destinationWarehouseId: string
  weightKg: number
}): Promise<MockRegionalRequirement> {
  const actor = requireActor(input.actorId, 'dispatcher')
  const warehouse = await getMockWarehouse(actor.companyId, input.destinationWarehouseId)
  if (!warehouse) throw new Error('Destination warehouse not found in company')

  const req: MockRegionalRequirement = {
    id: `REQ-${nextReqId++}`,
    companyId: actor.companyId,
    region: actor.region,
    destinationWarehouseId: warehouse.id,
    weightKg: input.weightKg,
    assignedTripId: null,
  }
  requirements.push(req)
  return req
}

export function hasUnfinishedMockTrip(driverId: string, companyId: string): boolean {
  return trips.some(t => t.companyId === companyId && t.driverId === driverId && t.status !== 'COMPLETED')
}

export async function createMockRegionalTrip(input: {
  actorId: string
  destinationWarehouseId: string
  driverId?: string | null
  status?: RegionalTripStatus
}): Promise<MockRegionalTrip> {
  const actor = requireActor(input.actorId, 'dispatcher')
  const warehouse = await getMockWarehouse(actor.companyId, input.destinationWarehouseId)
  if (!warehouse) throw new Error('Destination warehouse not found in company')

  if (input.driverId && input.status !== 'COMPLETED' && hasUnfinishedMockTrip(input.driverId, actor.companyId)) {
    throw new Error('Driver has an unfinished trip')
  }
  if (input.driverId) {
    const driver = requireActor(input.driverId, 'driver')
    if (driver.companyId !== actor.companyId || driver.region !== actor.region) {
      throw new Error('Driver company or region mismatch')
    }
  }
  const trip: MockRegionalTrip = {
    id: `TRIP-${nextTripId++}`,
    companyId: actor.companyId,
    region: actor.region,
    destinationWarehouseId: warehouse.id,
    driverId: input.driverId ?? null,
    status: input.status ?? 'PLANNED',
    completionOrder: input.status === 'COMPLETED' ? nextCompletionOrder++ : 0,
    routeOptimized: false,
    loadOptimized: false,
    requirementIds: [],
  }
  trips.push(trip)
  return trip
}

export function getMockRegionalTrip(tripId: string): MockRegionalTrip | null {
  return trips.find((t) => t.id === tripId) ?? null
}

export function listAllMockRegionalTrips(): readonly MockRegionalTrip[] {
  return trips
}

export function updateMockRegionalTrip(tripId: string, updater: (t: MockRegionalTrip) => MockRegionalTrip): MockRegionalTrip {
  const idx = trips.findIndex((t) => t.id === tripId)
  if (idx < 0) throw new Error('Trip not found')
  const previous = trips[idx]!
  const updated = updater(previous)
  // Hai lần hoàn tất trong cùng một mili giây vẫn phải có thứ tự xác định.
  const saved = updated.status === 'COMPLETED' && previous.status !== 'COMPLETED'
    ? { ...updated, completionOrder: nextCompletionOrder++ }
    : updated
  trips[idx] = saved
  return saved
}

export async function assignMockRequirementToTrip(actorId: string, requirementId: string, tripId: string): Promise<void> {
  const actor = requireActor(actorId, 'dispatcher')
  const reqIdx = requirements.findIndex((r) => r.id === requirementId)
  const tripIdx = trips.findIndex((t) => t.id === tripId)
  if (reqIdx < 0 || tripIdx < 0) throw new Error('Requirement or trip not found')

  const req = requirements[reqIdx]!
  const trip = trips[tripIdx]!

  if (req.companyId !== actor.companyId || trip.companyId !== actor.companyId) {
    throw new Error('Company mismatch')
  }
  if (req.region !== trip.region || actor.region !== trip.region) {
    throw new Error(`Region mismatch: requirement=${req.region}, trip=${trip.region}`)
  }

  requirements[reqIdx] = { ...req, assignedTripId: trip.id }
  trips[tripIdx] = { ...trip, requirementIds: [...trip.requirementIds, req.id] }
}

export function ensureWarehouseAccess(actorId: string, warehouseId: string, tripRegion: Region, companyId: string): void {
  const actor = requireActor(actorId, 'warehouse')
  if (actor.companyId !== companyId) throw new Error('Company mismatch')
  if (actor.region !== tripRegion) throw new Error(`Region mismatch: worker=${actor.region}, trip=${tripRegion}`)
  if (!isWorkerAssignedToWarehouse(warehouseId, actor.id)) {
    throw new Error('Warehouse worker is not assigned to this warehouse')
  }
}
