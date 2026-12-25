import { describe, expect, test } from 'vitest'
import { SPEC_CARTON_A } from '@/domain/fixtures/spec-samples'
import { createConstraintEngine } from '@/domain/constraints'
import { createMockDb, tripStatus, tripSubStatus, type MockDb, type NewTrip, type Trip } from '@/lib/mock-db'
import { runMockCandidates } from '@/services/optimization'
import { twoCartonResult } from '@/test/mock-db-samples'

/**
 * Chốt thứ tự điểm giao ở kho: điều phối viên giữ thứ tự đã nhập hoặc tự sắp lại rồi chốt, chuyến thành Đã lập kế hoạch mà không phải
 * tối ưu tuyến. Cùng luật với `POST /api/trips/{id}/confirm-stop-order` của máy chủ. Ba điểm thử giống `trip-route.test.ts`: cùng vĩ độ
 * với Kho Long Bình, cách kho 0,3° (A) · 0,1° (B) · 0,2° (C) kinh độ; giờ đến chép từ đó.
 */

const NOW = new Date('2026-09-14T05:00:00.000Z')
const LAT = 10.9294
const ENTERED = ['STOP-01', 'STOP-02', 'STOP-03']

function threeStopTrip(): NewTrip {
  return {
    name: 'Tuyến thử ba điểm', vehicleId: 'VEHICLE-001', scheduledDate: '2026-09-15',
    stops: [
      { id: 'STOP-01', name: 'Điểm A', address: 'A', lat: LAT, lng: 106.5747 },
      { id: 'STOP-02', name: 'Điểm B', address: 'B', lat: LAT, lng: 106.7747 },
      { id: 'STOP-03', name: 'Điểm C', address: 'C', lat: LAT, lng: 106.6747 },
    ],
    packages: [
      { ...SPEC_CARTON_A, id: 'PKG-001', quantity: 1, deliveryStop: 1 },
      { ...SPEC_CARTON_A, id: 'PKG-002', quantity: 1, deliveryStop: 2 },
    ],
  }
}

/** Điểm giữa (B) chưa có toạ độ. */
function tripWithoutCoordinates(): NewTrip {
  const trip = threeStopTrip()
  return { ...trip, stops: trip.stops.map(({ lat, lng, ...stop }) => (stop.id === 'STOP-02' ? stop : { ...stop, lat, lng })) }
}

function dispatcher(): MockDb {
  const db = createMockDb({ now: () => NOW })
  db.restoreSession('US-0001')
  return db
}

const SETTINGS = { method: 'MOCK', timeLimitSeconds: 10, randomSeed: 42, enforceLifo: true, prioritizeLowCenterOfGravity: false } as const

async function planOf(db: MockDb, trip: Trip) {
  return db.addRevision({ tripId: trip.id, request: { vehicle: await db.getVehicle('VEHICLE-001'), packages: trip.packages, settings: SETTINGS }, result: twoCartonResult() })
}

describe('keeping the order as entered', () => {
  test('makes a draft trip planned, with arrival times for exactly that order, and changes nothing else', async () => {
    const db = dispatcher()
    const draft = await db.createTrip(threeStopTrip())
    expect([tripStatus(draft), draft.stopOrder]).toStrictEqual(['DRAFT', undefined])

    const result = await db.confirmStopOrder(draft.id, ENTERED)
    expect(result).toStrictEqual({
      tripId: draft.id, status: 'PLANNED', orderChanged: false, loadPlansMarkedStale: false, routeAvailable: true,
      stops: [
        { stopId: 'STOP-01', number: 1, plannedArrival: '2026-09-15T01:51:05.719Z' },
        { stopId: 'STOP-02', number: 2, plannedArrival: '2026-09-15T02:40:09.532Z' },
        { stopId: 'STOP-03', number: 3, plannedArrival: '2026-09-15T03:12:11.438Z' },
      ],
      warnings: [],
    })
    const trip = await db.getTrip(draft.id)
    expect([tripStatus(trip), trip.stops, trip.packages, trip.inputVersion]).toStrictEqual(['PLANNED', draft.stops, draft.packages, draft.inputVersion])
    expect(trip.stopOrder).toStrictEqual({ stopIds: ENTERED, confirmedAt: '2026-09-14T05:00:00.000Z', confirmedBy: 'US-0001' })
    expect((await db.getTripEta(trip.id))?.stops.map((stop) => stop.number)).toStrictEqual([1, 2, 3])
    expect((await db.listEvents())[0]).toMatchObject({
      action: 'trip.stopOrderConfirmed', actorId: 'US-0001', target: { type: 'trip', id: trip.id }, params: { stops: 3, totalKm: 85.2, totalMinutes: 147, lateStops: 0 },
    })
  })

  test('confirming the same order again leaves the load plan valid and keeps the route it already has', async () => {
    let now = NOW
    const db = createMockDb({ now: () => now })
    db.restoreSession('US-0001')
    const draft = await db.createTrip(threeStopTrip())
    await db.confirmStopOrder(draft.id, ENTERED)
    const plan = await planOf(db, await db.getTrip(draft.id))
    const before = await db.getTrip(draft.id)

    now = new Date('2026-09-14T06:00:00.000Z')
    const events = (await db.listEvents()).length
    expect(await db.confirmStopOrder(draft.id, ENTERED)).toMatchObject({ status: 'PLANNED', orderChanged: false, loadPlansMarkedStale: false, routeAvailable: true })
    const after = await db.getTrip(draft.id)
    expect([after, (await db.listEvents()).length]).toStrictEqual([before, events])
    expect(tripSubStatus(after, [plan])).toStrictEqual({ kind: 'awaitingApproval' })
  })

  test('the entered order 3, 1, 2 is stored as it is and the loading optimization follows it, last delivery deepest', async () => {
    const db = dispatcher()
    const base = threeStopTrip()
    const [a, b, c] = base.stops
    // Ba điểm nhập theo thứ tự C, A, B: gần nhất trước sẽ là B, C, A — thứ tự nhập không trùng với tối ưu tuyến
    const packages = [1, 2, 3].map((deliveryStop) => ({ ...SPEC_CARTON_A, id: `PKG-00${deliveryStop}`, quantity: 6, deliveryStop }))
    const draft = await db.createTrip({ ...base, stops: [c!, a!, b!], packages })
    await expect(db.saveOptimizationRun({ tripId: draft.id, request: { vehicle: await db.getVehicle('VEHICLE-001'), packages, settings: SETTINGS }, jobId: 'MOCK-1', plans: [] }))
      .rejects.toMatchObject({ code: 'ROUTE_NOT_PLANNED' })

    await db.confirmStopOrder(draft.id, ['STOP-03', 'STOP-01', 'STOP-02'])
    const trip = await db.getTrip(draft.id)
    expect([tripStatus(trip), trip.stops.map((stop) => stop.name)]).toStrictEqual(['PLANNED', ['Điểm C', 'Điểm A', 'Điểm B']])
    expect((await db.getTripReadiness(trip.id)).checks.find((check) => check.code === 'ROUTE_PLANNED')?.status).toBe('pass')

    const request = { vehicle: await db.getVehicle('VEHICLE-001'), packages: trip.packages, settings: SETTINGS }
    const run = runMockCandidates(request)
    const { revisions } = await db.saveOptimizationRun({ tripId: trip.id, request, jobId: run.jobId, plans: run.plans })
    expect(revisions.length).toBeGreaterThan(0)
    for (const { result } of revisions) {
      expect([result.metrics.placedCount, result.unplacedPackages]).toStrictEqual([18, []])
      const { issues } = createConstraintEngine({ ...request, placements: result.placements }).evaluateAll()
      expect(issues.filter((issue) => issue.code === 'LIFO_BLOCKED')).toStrictEqual([])
    }
  })
})

describe('arranging the stops by hand', () => {
  test('stores the new order, moves the package lines with their stops and makes the load plan out of date', async () => {
    const db = dispatcher()
    const draft = await db.createTrip(threeStopTrip())
    await db.confirmStopOrder(draft.id, ENTERED)
    const plan = await planOf(db, await db.getTrip(draft.id))

    const result = await db.confirmStopOrder(draft.id, ['STOP-02', 'STOP-03', 'STOP-01'])
    expect(result).toMatchObject({ status: 'PLANNED', orderChanged: true, loadPlansMarkedStale: true, routeAvailable: true, warnings: [] })
    expect(result.stops).toStrictEqual([
      { stopId: 'STOP-02', number: 1, plannedArrival: '2026-09-15T01:17:01.906Z' },
      { stopId: 'STOP-03', number: 2, plannedArrival: '2026-09-15T01:49:03.812Z' },
      { stopId: 'STOP-01', number: 3, plannedArrival: '2026-09-15T02:21:05.718Z' },
    ])
    const trip = await db.getTrip(draft.id)
    expect(trip.packages.map((line) => [line.id, line.deliveryStop])).toStrictEqual([['PKG-001', 3], ['PKG-002', 1]])
    expect(tripSubStatus(trip, [plan])).toStrictEqual({ kind: 'stale' })
    // Kiện kho kiện của dòng vẫn ở đúng điểm giao của nó
    const pooled = (await db.listPackages()).filter((pkg) => pkg.tripId === trip.id).map((pkg) => [pkg.packageCode, pkg.stopId])
    expect(pooled).toStrictEqual([['PKG-001-01', 'STOP-01'], ['PKG-002-01', 'STOP-02']])
    // Đổi thứ tự lần nữa: phương án đã lỗi thời từ trước nên không có bản nào "vừa" lỗi thời
    expect(await db.confirmStopOrder(draft.id, ENTERED)).toMatchObject({ orderChanged: true, loadPlansMarkedStale: false })
  })

  test('after the route was optimized, the last word is the order arranged by hand and its arrival times', async () => {
    const db = dispatcher()
    const optimized = await db.optimizeTripRoute((await db.createTrip(threeStopTrip())).id)
    expect(optimized.stops.map((stop) => stop.id)).toStrictEqual(['STOP-02', 'STOP-03', 'STOP-01'])
    const plan = await planOf(db, optimized)

    expect(await db.confirmStopOrder(optimized.id, ENTERED)).toMatchObject({ orderChanged: true, loadPlansMarkedStale: true })
    const trip = await db.getTrip(optimized.id)
    expect(trip.stops.map((stop) => stop.id)).toStrictEqual(ENTERED)
    expect(trip.routePlan?.stops[0]).toStrictEqual({ stopId: 'STOP-01', eta: '2026-09-15T01:51:05.719Z' })
    expect([tripStatus(trip), tripSubStatus(trip, [plan])]).toStrictEqual(['PLANNED', { kind: 'stale' }])
  })
})

describe('no route for the confirmed order', () => {
  test('a stop without coordinates does not block the confirmation: planned, no arrival time, and the reason', async () => {
    const db = dispatcher()
    const draft = await db.createTrip(tripWithoutCoordinates())
    await expect(db.optimizeTripRoute(draft.id)).rejects.toMatchObject({ code: 'MISSING_STOP_COORDINATES', params: { stopNumbers: [2] } })

    const result = await db.confirmStopOrder(draft.id, ['STOP-03', 'STOP-01', 'STOP-02'])
    expect(result).toStrictEqual({
      tripId: draft.id, status: 'PLANNED', orderChanged: true, loadPlansMarkedStale: false, routeAvailable: false,
      stops: ['STOP-03', 'STOP-01', 'STOP-02'].map((stopId, index) => ({ stopId, number: index + 1, plannedArrival: null })),
      warnings: ['MISSING_STOP_COORDINATES'],
    })
    const trip = await db.getTrip(draft.id)
    expect([tripStatus(trip), trip.routePlan, await db.getTripEta(trip.id)]).toStrictEqual(['PLANNED', undefined, null])
    expect((await db.getTripReadiness(trip.id)).checks.find((check) => check.code === 'ROUTE_PLANNED')?.status).toBe('pass')
    expect((await db.listEvents())[0]?.params).toStrictEqual({ stops: 3 })
  })

  test('the route appears once the missing coordinates are filled in, and disappears again without them — still planned', async () => {
    const db = dispatcher()
    const draft = await db.createTrip(tripWithoutCoordinates())
    await db.confirmStopOrder(draft.id, ENTERED)
    const filled = await db.updateTrip(draft.id, { stops: threeStopTrip().stops })
    expect([tripStatus(filled), filled.routePlan?.stops[1]]).toStrictEqual(['PLANNED', { stopId: 'STOP-02', eta: '2026-09-15T02:40:09.532Z' }])
    const lost = await db.updateTrip(draft.id, { stops: tripWithoutCoordinates().stops })
    expect([tripStatus(lost), lost.routePlan]).toStrictEqual(['PLANNED', undefined])
  })

  test('adding or removing a stop sends the trip back to draft even when it never had a route', async () => {
    const db = dispatcher()
    const draft = await db.createTrip(tripWithoutCoordinates())
    await db.confirmStopOrder(draft.id, ENTERED)
    const added = await db.updateTrip(draft.id, { stops: [...draft.stops, { id: 'STOP-04', name: 'Điểm D', address: 'D' }] })
    expect([tripStatus(added), added.stopOrder]).toStrictEqual(['DRAFT', undefined])
    await db.confirmStopOrder(draft.id, [...ENTERED, 'STOP-04'])
    // Thay điểm D bằng điểm E: số điểm không đổi nhưng tập điểm đổi
    const swapped = await db.updateTrip(draft.id, { stops: [...draft.stops, { id: 'STOP-05', name: 'Điểm E', address: 'E' }] })
    expect(tripStatus(swapped)).toBe('DRAFT')
    await db.confirmStopOrder(draft.id, [...ENTERED, 'STOP-05'])
    expect(tripStatus(await db.updateTrip(draft.id, { stops: draft.stops }))).toBe('DRAFT')
  })
})

describe('refusals write nothing', () => {
  test.each([
    ['empty', []],
    ['a stop left out', ['STOP-01', 'STOP-02']],
    ['a stop listed twice', ['STOP-01', 'STOP-02', 'STOP-02']],
    ['one stop too many', ['STOP-01', 'STOP-02', 'STOP-03', 'STOP-03']],
    ['an unknown stop', ['STOP-01', 'STOP-02', 'STOP-99']],
  ])('%s', async (_, stopIds) => {
    const db = dispatcher()
    const draft = await db.createTrip(threeStopTrip())
    const events = (await db.listEvents()).length
    await expect(db.confirmStopOrder(draft.id, stopIds)).rejects.toMatchObject({ code: 'STOP_ORDER_INVALID', params: { tripId: draft.id } })
    expect([await db.getTrip(draft.id), (await db.listEvents()).length]).toStrictEqual([draft, events])
  })

  test('a trip without stops has nothing to confirm', async () => {
    const db = dispatcher()
    const empty = await db.createTrip({ ...threeStopTrip(), stops: [], packages: [] })
    await expect(db.confirmStopOrder(empty.id, [])).rejects.toMatchObject({ code: 'STOP_ORDER_INVALID' })
  })

  test('once the warehouse has started, and for anyone but a dispatcher', async () => {
    const db = dispatcher()
    const loading = await db.getTrip('TRIP-011')
    await expect(db.confirmStopOrder(loading.id, loading.stops.map((stop) => stop.id))).rejects.toMatchObject({ code: 'TRIP_LOCKED', params: { phase: 'loading' } })
    db.restoreSession('US-0002')
    await expect(db.confirmStopOrder('TRIP-014', ENTERED)).rejects.toMatchObject({ code: 'ROLE_NOT_ALLOWED' })
  })
})

test('optimizing the route confirms the order too; the seed trips that have a load plan are all confirmed', async () => {
  const db = dispatcher()
  const optimized = await db.optimizeTripRoute((await db.createTrip(threeStopTrip())).id)
  expect(optimized.stopOrder).toStrictEqual({ stopIds: ['STOP-02', 'STOP-03', 'STOP-01'], confirmedAt: '2026-09-14T05:00:00.000Z', confirmedBy: 'US-0001' })
  const seed = (await createMockDb().listTrips())
  expect(seed.filter((trip) => trip.stopOrder === undefined).map((trip) => trip.id)).toStrictEqual(['TRIP-004', 'TRIP-014', 'TRIP-PN-002'])
  for (const trip of seed) if (trip.stopOrder) expect(trip.stopOrder.stopIds, trip.id).toStrictEqual(trip.stops.map((stop) => stop.id))
})
