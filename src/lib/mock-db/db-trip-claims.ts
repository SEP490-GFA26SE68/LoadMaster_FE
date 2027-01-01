import { getMockWarehouse } from './db-company-warehouses'
import {
  ensureWarehouseAccess,
  hasUnfinishedMockTrip,
  getMockRegionalTrip,
  listAllMockRegionalTrips,
  updateMockRegionalTrip,
  type MockRegionalTrip,
} from './db-regional-operations'
import { getMockRegionalUser } from './db-regional-staff'

export type MockTripClaim = {
  readonly id: string
  readonly companyId: string
  readonly tripId: string
  readonly driverId: string
  readonly status: 'PENDING' | 'APPROVED' | 'REJECTED'
}

export type OpenTripForDriverView = {
  readonly trip: MockRegionalTrip
  readonly claimable: boolean
  readonly disabled: boolean
  readonly reason: string | null
}

let nextClaimId = 1
let claims: MockTripClaim[] = []

export function resetMockTripClaims(): void {
  nextClaimId = 1
  claims = []
}

export async function optimizeMockRegionalTrip(dispatcherId: string, tripId: string): Promise<MockRegionalTrip> {
  const actor = getMockRegionalUser(dispatcherId)
  if (!actor || actor.role !== 'dispatcher') throw new Error('Only dispatcher can optimize')
  const trip = getMockRegionalTrip(tripId)
  if (!trip) throw new Error('Trip not found')
  if (actor.companyId !== trip.companyId) throw new Error('Company mismatch')
  if (actor.region !== trip.region) throw new Error(`Region mismatch: dispatcher=${actor.region}, trip=${trip.region}`)

  return updateMockRegionalTrip(tripId, (t) => ({ ...t, routeOptimized: true, loadOptimized: true }))
}

export async function completeMockWarehouseLoading(
  warehouseWorkerId: string,
  tripId: string,
  warehouseId: string,
): Promise<MockRegionalTrip> {
  const trip = getMockRegionalTrip(tripId)
  if (!trip) throw new Error('Trip not found')
  ensureWarehouseAccess(warehouseWorkerId, warehouseId, trip.region, trip.companyId)
  if (!trip.loadOptimized) throw new Error('Load plan must be optimized first')

  return updateMockRegionalTrip(tripId, (t) => ({ ...t, status: 'LOADED' }))
}

export async function completeMockDriverTrip(driverId: string, tripId: string): Promise<MockRegionalTrip> {
  const driver = getMockRegionalUser(driverId)
  if (!driver || driver.role !== 'driver') throw new Error('Only driver can complete trip')
  const trip = getMockRegionalTrip(tripId)
  if (!trip || trip.driverId !== driver.id) throw new Error('Trip not assigned to driver')

  return updateMockRegionalTrip(tripId, (t) => ({ ...t, status: 'COMPLETED' }))
}

function getLatestCompletedTripForDriver(driverId: string, companyId: string): MockRegionalTrip | null {
  const driverTrips = listAllMockRegionalTrips().filter(
    (t) => t.companyId === companyId && t.driverId === driverId && t.status !== 'OPEN',
  )
  if (hasUnfinishedMockTrip(driverId, companyId)) return null
  return driverTrips.reduce<MockRegionalTrip | null>((latest, trip) =>
    !latest || trip.completionOrder > latest.completionOrder ? trip : latest, null)
}

export async function listMockOpenTripsForDriver(driverId: string): Promise<OpenTripForDriverView[]> {
  const driver = getMockRegionalUser(driverId)
  if (!driver || driver.role !== 'driver') throw new Error('Driver not found')

  const completedTrip = getLatestCompletedTripForDriver(driver.id, driver.companyId)
  const destWarehouse = completedTrip
    ? await getMockWarehouse(driver.companyId, completedTrip.destinationWarehouseId)
    : null

  if (!destWarehouse) return []
  return listAllMockRegionalTrips()
    .filter((trip) => trip.companyId === driver.companyId && trip.region === destWarehouse.region
      && trip.status === 'OPEN' && trip.driverId === null)
    .map((trip) => ({ trip, claimable: true, disabled: false, reason: null }))
}

export async function claimMockTrip(driverId: string, tripId: string): Promise<MockTripClaim> {
  const driver = getMockRegionalUser(driverId)
  if (!driver || driver.role !== 'driver') throw new Error('Driver not found')

  const completedTrip = getLatestCompletedTripForDriver(driver.id, driver.companyId)
  if (!completedTrip) {
    throw new Error('Cannot claim open trip before completing current trip')
  }
  const destWarehouse = await getMockWarehouse(driver.companyId, completedTrip.destinationWarehouseId)
  if (!destWarehouse) throw new Error('Destination warehouse not found')

  const trip = getMockRegionalTrip(tripId)
  if (!trip || trip.companyId !== driver.companyId || trip.status !== 'OPEN' || trip.driverId !== null) {
    throw new Error('Open trip not available')
  }
  if (trip.region !== destWarehouse.region) {
    throw new Error(`Region mismatch: trip=${trip.region}, destinationWarehouse=${destWarehouse.region}`)
  }

  const claim: MockTripClaim = {
    id: `CLAIM-${nextClaimId++}`,
    companyId: driver.companyId,
    tripId: trip.id,
    driverId: driver.id,
    status: 'PENDING',
  }
  claims.push(claim)
  return claim
}

export async function approveMockTripClaim(dispatcherId: string, tripId: string, claimId: string): Promise<MockTripClaim> {
  const actor = getMockRegionalUser(dispatcherId)
  if (!actor || actor.role !== 'dispatcher') throw new Error('Only dispatcher can approve claim')
  const trip = getMockRegionalTrip(tripId)
  if (!trip || trip.companyId !== actor.companyId) throw new Error('Trip not found in company')
  if (actor.region !== trip.region) throw new Error(`Region mismatch: dispatcher=${actor.region}, trip=${trip.region}`)

  const idx = claims.findIndex((c) => c.id === claimId && c.tripId === tripId)
  if (idx < 0) throw new Error('Claim not found')
  const pending = claims[idx]!
  const eligible = await listMockOpenTripsForDriver(pending.driverId)
  if (hasUnfinishedMockTrip(pending.driverId, trip.companyId)) throw new Error('Driver has an unfinished trip')
  if (claims[idx]?.status !== 'PENDING' || getMockRegionalTrip(tripId)?.driverId !== null
    || !eligible.some(item => item.trip.id === tripId)) throw new Error('Trip no longer available')
  const approved: MockTripClaim = { ...claims[idx]!, status: 'APPROVED' }
  claims[idx] = approved
  updateMockRegionalTrip(tripId, (t) => ({ ...t, driverId: approved.driverId, status: 'PLANNED' }))
  return approved
}
