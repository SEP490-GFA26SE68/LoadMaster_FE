import { expect, test } from 'vitest'
import type { LiveMonitoring, LiveStop, MonitoringTrip } from '@/features/monitoring/monitoring-api'
import type { TripRow } from '@/features/trips/trip-list'
import type { ServerWarehouseTrip } from '@/features/warehouse/warehouse-server-api'
import type { WarehouseTripRow } from '@/features/warehouse/warehouse-trips'
import { dockTripOf, roadFactsOf, serverWarehouseFact, warehouseFact } from './dock-facts'

const row: TripRow = {
  id: 'TRIP-012', name: 'Tuyến Bình Dương', scheduledDate: '2026-09-15', departureAt: '2026-09-14T23:30:00.000Z',
  vehicleId: 'VEHICLE-001', vehicleName: 'Hino 300 · 51C-482.16', driverId: null, driverName: null, route: '', packageCount: 120, stopCount: 3,
  volumePercent: null, hasActiveRoutePlan: true, status: 'PLANNED', sub: null, extraSub: null, phase: 'planning',
}

test('a mock trip keeps its own id as the code and reads its plan from the sub status', () => {
  const planOf = (sub: TripRow['sub']) => dockTripOf({ ...row, sub }, false).plan
  expect(dockTripOf(row, false)).toMatchObject({ code: 'TRIP-012', serverId: null, day: '2026-09-15', departureAt: '2026-09-14T23:30:00.000Z', packageCount: 120 })
  expect(planOf(null)).toBe('none')
  expect(planOf({ kind: 'awaitingApproval' })).toBe('ready')
  expect(planOf({ kind: 'approved' })).toBe('approved')
  expect(planOf({ kind: 'stale' })).toBe('stale')
  // Chuyến đã sang kho: dòng phụ nói tiến độ kho, không nói về phương án
  expect(dockTripOf({ ...row, status: 'LOADING', sub: { kind: 'loaded' } }, false).plan).toBeNull()
})

test('a server trip shows its trip code, keeps the numeric id, and never guesses a plan', () => {
  const trip = dockTripOf({ ...row, id: '57', tripCode: 'TRIP-2026-1101', departureAt: undefined }, true)
  expect(trip).toMatchObject({ code: 'TRIP-2026-1101', serverId: '57', plan: null, departureAt: null })
})

const mockWarehouse: WarehouseTripRow = {
  id: 'TRIP-010', name: '', scheduledDate: '2026-09-14', vehicleName: '', status: 'LOADING', sub: null, manualSub: null,
  stage: 'loading', step: 'staging', total: 280, recorded: 110, damaged: 0, shortages: 2, replan: undefined, recheck: 0,
}

test('the mock warehouse counts staged or loaded packages by step', () => {
  expect(warehouseFact(mockWarehouse)).toEqual({ code: 'TRIP-010', stage: 'working', staged: 110, loaded: 0, total: 280, shortages: 2, replanReason: null })
  expect(warehouseFact({ ...mockWarehouse, step: 'loading' })).toMatchObject({ stage: 'working', staged: 280, loaded: 110 })
  expect(warehouseFact({ ...mockWarehouse, stage: 'loaded' })).toMatchObject({ stage: 'loaded', staged: 280, loaded: 280 })
  expect(warehouseFact({ ...mockWarehouse, stage: 'waiting' })).toMatchObject({ stage: 'waiting', staged: null, loaded: null })
  expect(warehouseFact({ ...mockWarehouse, stage: 'stale', replan: { reason: 'DAMAGED', unload: true } })).toMatchObject({ stage: 'replan', replanReason: 'damaged' })
  expect(warehouseFact({ ...mockWarehouse, stage: 'stale', replan: { reason: 'SHORTAGE', unload: false } })).toMatchObject({ stage: 'replan', replanReason: 'shortage' })
  expect(warehouseFact({ ...mockWarehouse, stage: 'stale' })).toMatchObject({ stage: 'replan', replanReason: null })
})

const serverWarehouse: ServerWarehouseTrip = {
  id: '57', code: 'TRIP-2026-1101', name: null, vehicle: '', departureAt: null, packageCount: 90, staged: 90, loaded: 30,
  stage: 'loading', status: 'LOADING', replanReason: null,
}

test('the server warehouse numbers are read as they are; a missing number stays unknown', () => {
  expect(serverWarehouseFact(serverWarehouse)).toEqual({ code: 'TRIP-2026-1101', stage: 'working', staged: 90, loaded: 30, total: 90, shortages: 0, replanReason: null })
  expect(serverWarehouseFact({ ...serverWarehouse, loaded: null, packageCount: null })).toMatchObject({ loaded: null, total: null })
  expect(serverWarehouseFact({ ...serverWarehouse, stage: 'stale', replanReason: 'shortage' })).toMatchObject({ stage: 'replan', replanReason: 'shortage' })
})

const board: MonitoringTrip = {
  tripId: 'TRIP-009', name: '', vehicleName: '', driverName: null, depot: { name: 'Kho Long Bình', lat: 10.93, lng: 106.87 },
  stops: [
    { id: 'STOP-01', number: 1, name: 'Co.opmart', lat: 10.98, lng: 106.65, arrivedAt: '2026-09-14T01:00:00.000Z', completedAt: '2026-09-14T01:20:00.000Z' },
    { id: 'STOP-02', number: 2, name: 'Nhà sách', lat: 10.99, lng: 106.66 },
    { id: 'STOP-03', number: 3, name: 'Bếp ăn' },
  ],
}
const stop = (number: number, extra: Partial<LiveStop> = {}): LiveStop => ({ stopId: `STOP-0${number}`, number, ...extra })
const live = (stops: LiveStop[], extra: Partial<LiveMonitoring> = {}): LiveMonitoring => ({
  tripId: 'TRIP-009', stops, alerts: [], exceptions: [], refreshMs: 30_000, isMockResult: true,
  location: { lat: 10.95, lng: 106.7, speedKmh: 40, heading: 270, recordedAt: '2026-09-14T02:00:00.000Z', source: 'SIMULATED' }, ...extra,
})

test('the road joins the board with the live reading: what is done, where the truck is, how late the rest is', () => {
  const [fact] = roadFactsOf([board], [live([stop(2, { eta: '2026-09-14T03:00:00.000Z', deadline: '2026-09-14T02:30:00.000Z', deadlineStatus: 'MISSED' }), stop(3)])])
  expect(fact).toMatchObject({ code: 'TRIP-009', depot: { lat: 10.93, lng: 106.87 }, vehicle: { lat: 10.95, lng: 106.7 }, incidents: 0, isMockResult: true })
  expect(fact?.stops.map(({ number, done, arrived, eta, level }) => ({ number, done, arrived, eta, level }))).toEqual([
    { number: 1, done: true, arrived: true, eta: null, level: null },
    { number: 2, done: false, arrived: false, eta: '2026-09-14T03:00:00.000Z', level: 'MISSED' },
    { number: 3, done: false, arrived: false, eta: null, level: null },
  ])
  // Điểm chưa có toạ độ không có chỗ trên đường
  expect(fact?.stops[2]?.point).toBeNull()
})

test('the server lists every open stop, so a stop missing from it is already delivered', () => {
  const [fact] = roadFactsOf([{ ...board, stops: board.stops.map((stop) => ({ ...stop, completedAt: undefined })) }], [live([stop(2), stop(3)], { isMockResult: false })])
  expect(fact?.stops.map(({ done }) => done)).toEqual([true, false, false])
  expect(fact?.isMockResult).toBe(false)
})

test('without a live reading the road still has its stops, no truck and no arrival times', () => {
  const [fact] = roadFactsOf([board], [])
  expect(fact).toMatchObject({ vehicle: null, incidents: 0, isMockResult: false })
  expect(fact?.stops.map(({ done }) => done)).toEqual([true, false, false])
})
