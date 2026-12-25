import { expect, test, vi } from 'vitest'
import type { TripException, TripLiveStop } from '@/lib/mock-db'
import type { LiveMonitoring, LiveStop, MonitoringBoard, MonitoringTrip } from './monitoring-api'
import { monitoringEvents, publish, publishFleet, subscribe } from './monitoring-events'
import { deadlineLevel, doneWithoutTime, escalationRows, matchesFilter, MONITORING_EXCEPTION_PAGE_SIZE, MONITORING_HISTORY_PAGE_SIZE, pageIndexOfTrip, pagedTrips, selectedTripId, tripSummary, worstDeadline } from './monitoring-view'

const trip = (tripId: string, stops: string[]): MonitoringTrip => ({
  tripId, name: `Tuyến ${tripId}`, vehicleName: 'Thaco Ollin 720 · 61C-339.05', driverName: 'Ngô Văn Bảo',
  depot: { name: 'Kho Long Bình', lat: 10.9294, lng: 106.8747 },
  stops: stops.map((name, index) => ({ id: `STOP-0${index + 1}`, number: index + 1, name })),
})
const stop = (number: number, extra: Partial<TripLiveStop> = {}): TripLiveStop => ({ stopId: `STOP-0${number}`, number, eta: `2026-09-14T0${number}:00:00.000Z`, ...extra })
const exception = (id: string, status: TripException['status'], reportedAt: string): TripException => ({
  id, tripId: 'TRIP-A', type: 'TRAFFIC', description: 'Kẹt xe ở ngã tư Vũng Tàu', delayMinutes: 20, status, reportedAt, reportedBy: 'US-0001',
})
/** Điểm chưa có toạ độ: máy chủ không tính được giờ đến. */
const noEta = (number: number, extra: Partial<LiveStop> = {}): LiveStop => ({ stopId: `STOP-0${number}`, number, ...extra })
const live = (tripId: string, stops: LiveStop[], exceptions: TripException[] = []): LiveMonitoring => ({
  tripId, location: null, stops, alerts: [], exceptions, refreshMs: 30_000, isMockResult: true,
})

const A = trip('TRIP-A', ['Co.opmart Bình Dương', 'Nhà sách Phương Nam', 'Bếp ăn Sóng Thần'])
const B = trip('TRIP-B', ['Kho Bách Hoá Xanh Dĩ An'])

test('the worst deadline level of the open stops; stops without a deadline do not count', () => {
  expect(worstDeadline([])).toBeNull()
  expect(worstDeadline([stop(1), stop(2)])).toBeNull()
  expect(worstDeadline([stop(1, { deadlineStatus: 'OK' }), stop(2)])).toBe('OK')
  expect(worstDeadline([stop(1, { deadlineStatus: 'MISSED' }), stop(2, { deadlineStatus: 'AT_RISK' }), stop(3, { deadlineStatus: 'OK' })])).toBe('MISSED')
  expect(worstDeadline([stop(1, { deadlineStatus: 'OK' }), stop(2, { deadlineStatus: 'AT_RISK' })])).toBe('AT_RISK')
})

test('a deadline without an arrival time is its own level: neither "no deadline" nor "on time"', () => {
  const deadline = '2026-09-14T03:10:00.000Z'
  expect(deadlineLevel(noEta(1))).toBeNull()
  expect(deadlineLevel(noEta(1, { deadline }))).toBe('UNKNOWN')
  expect(deadlineLevel(noEta(1, { deadline, deadlineStatus: 'MISSED' }))).toBe('MISSED')
  expect(deadlineLevel(stop(1, { deadline, deadlineStatus: 'OK' }))).toBe('OK')
  // Cả chuyến: một điểm chưa biết thì không nói chuyến kịp hạn; nguy cơ trễ thật vẫn đứng trên
  expect(worstDeadline([stop(1, { deadlineStatus: 'OK' }), noEta(2, { deadline })])).toBe('UNKNOWN')
  expect(worstDeadline([noEta(2, { deadline }), stop(1, { deadlineStatus: 'AT_RISK' })])).toBe('AT_RISK')
  const summary = tripSummary(A, live('TRIP-A', [noEta(2, { deadline })]))
  expect(summary).toStrictEqual({ next: { stopId: 'STOP-02', number: 2, deadline, name: 'Nhà sách Phương Nam' }, worst: 'UNKNOWN', activeExceptions: 0, lateRisk: false })
  expect(tripSummary(A, live('TRIP-A', [noEta(2, { deadline, deadlineStatus: 'MISSED' })])).lateRisk).toBe(true)
})

test('a row summarises the next stop, the worst level and the incidents still to handle', () => {
  expect(tripSummary(A, undefined)).toStrictEqual({ next: null, worst: null, activeExceptions: 0, lateRisk: false })
  const summary = tripSummary(A, live('TRIP-A', [stop(2, { arrived: true }), stop(3, { deadline: '2026-09-14T03:10:00.000Z', deadlineStatus: 'AT_RISK' })], [
    exception('EXC-001', 'RESOLVED', '2026-09-14T01:00:00.000Z'), exception('EXC-002', 'OPEN', '2026-09-14T01:30:00.000Z'), exception('EXC-003', 'ESCALATED', '2026-09-14T01:40:00.000Z'),
  ]))
  expect(summary).toStrictEqual({
    next: { stopId: 'STOP-02', number: 2, eta: '2026-09-14T02:00:00.000Z', arrived: true, name: 'Nhà sách Phương Nam' },
    worst: 'AT_RISK', activeExceptions: 2, lateRisk: true,
  })
  expect(tripSummary(B, live('TRIP-B', [stop(1, { deadlineStatus: 'OK' })])).lateRisk).toBe(false)
})

test('a stop missing from the arrival times counts as delivered only when the server times the trip and the vehicle has a position', () => {
  const stopOf = (number: number, extra: Partial<MonitoringTrip['stops'][number]> = {}) => ({ id: `STOP-0${number}`, number, name: `Điểm ${number}`, lat: 10.95, lng: 106.82, ...extra })
  const running: LiveMonitoring = {
    ...live('TRIP-A', [stop(2), noEta(3)]),
    isMockResult: false,
    location: { lat: 10.92, lng: 106.8, speedKmh: 40, heading: 270, recordedAt: '2026-09-14T01:00:00.000Z', source: 'GPS' },
  }
  expect(doneWithoutTime(stopOf(1), running)).toBe(true)
  expect(doneWithoutTime(stopOf(2), running)).toBe(false)
  // Máy chủ liệt kê cả điểm chưa có toạ độ (không kèm giờ đến), nên vắng mặt luôn là đã giao
  expect(doneWithoutTime(stopOf(3, { lat: undefined, lng: undefined }), running)).toBe(false)
  expect(doneWithoutTime(stopOf(1, { lat: undefined, lng: undefined }), running)).toBe(true)
  expect(doneWithoutTime(stopOf(1), { ...live('TRIP-A', []), isMockResult: false })).toBe(false)
  // Kho mẫu luôn ghi giờ hoàn tất: thiếu giờ nghĩa là chưa giao
  expect(doneWithoutTime(stopOf(1), { ...running, isMockResult: true })).toBe(false)
  expect(doneWithoutTime(stopOf(1), undefined)).toBe(false)
  expect(doneWithoutTime(stopOf(1, { completedAt: '2026-09-14T00:50:00.000Z' }), running)).toBe(false)
})

test('exceptions and location history page to the same card height as each other', () => {
  expect(pagedTrips(['a', 'b'], 0, MONITORING_EXCEPTION_PAGE_SIZE).items).toEqual(['a'])
  expect(pagedTrips(['a', 'b'], 1, MONITORING_EXCEPTION_PAGE_SIZE).items).toEqual(['b'])
  expect(pagedTrips([1, 2, 3, 4, 5, 6, 7], 0, MONITORING_HISTORY_PAGE_SIZE).items).toEqual([1, 2, 3, 4, 5, 6])
  expect(pagedTrips([1, 2, 3, 4, 5, 6, 7], 1, MONITORING_HISTORY_PAGE_SIZE).items).toEqual([7])
})

test('the trip list next to the map pages two trips at a time', () => {
  const trips = [A, B, trip('TRIP-C', ['Kho 3']), trip('TRIP-D', ['Kho 4']), trip('TRIP-E', ['Kho 5'])]
  expect(pagedTrips(trips, 0)).toEqual({ pageIndex: 0, pageCount: 3, items: [A, B] })
  expect(pagedTrips(trips, 1).items.map((item) => item.tripId)).toEqual(['TRIP-C', 'TRIP-D'])
  expect(pagedTrips(trips, 2).items.map((item) => item.tripId)).toEqual(['TRIP-E'])
  expect(pagedTrips(trips, 9).pageIndex).toBe(2)
  expect(pagedTrips([], -1)).toEqual({ pageIndex: 0, pageCount: 1, items: [] })
  expect(pageIndexOfTrip(trips, 'TRIP-E')).toBe(2)
  expect(pageIndexOfTrip(trips, 'TRIP-Z')).toBeNull()
  expect(pageIndexOfTrip(trips, null)).toBeNull()
})

test('the two filters narrow together, and the selected trip falls back to the first visible one', () => {
  const late = { next: null, worst: 'MISSED' as const, activeExceptions: 0, lateRisk: true }
  const incident = { next: null, worst: null, activeExceptions: 1, lateRisk: false }
  expect([late, incident].map((summary) => matchesFilter(summary, { late: false, incidents: false }))).toStrictEqual([true, true])
  expect([late, incident].map((summary) => matchesFilter(summary, { late: true, incidents: false }))).toStrictEqual([true, false])
  expect([late, incident].map((summary) => matchesFilter(summary, { late: false, incidents: true }))).toStrictEqual([false, true])
  expect([late, incident].map((summary) => matchesFilter(summary, { late: true, incidents: true }))).toStrictEqual([false, false])

  expect(selectedTripId([A, B], 'TRIP-B')).toBe('TRIP-B')
  expect(selectedTripId([A, B], 'TRIP-Z')).toBe('TRIP-A')
  expect(selectedTripId([A, B], null)).toBe('TRIP-A')
  expect(selectedTripId([], 'TRIP-A')).toBeNull()
})

test('the manager tab lists escalated incidents oldest first, with the stops that have a deadline — or the next stop when none has', () => {
  const board: MonitoringBoard = { trips: [A, B], userNames: {} }
  const fleet = [
    live('TRIP-A', [stop(2), stop(3)], [exception('EXC-002', 'ESCALATED', '2026-09-14T01:30:00.000Z'), exception('EXC-004', 'OPEN', '2026-09-14T01:50:00.000Z')]),
    live('TRIP-B', [stop(1, { deadline: '2026-09-14T03:10:00.000Z', deadlineStatus: 'MISSED' })], [{ ...exception('EXC-001', 'ESCALATED', '2026-09-14T01:10:00.000Z'), tripId: 'TRIP-B' }]),
    live('TRIP-GONE', [], [exception('EXC-009', 'ESCALATED', '2026-09-14T00:10:00.000Z')]),
  ]
  const rows = escalationRows(board, fleet)
  expect(rows.map((row) => [row.exception.id, row.trip.tripId, row.stops.map((item) => `${item.number}:${item.name}`)])).toStrictEqual([
    ['EXC-001', 'TRIP-B', ['1:Kho Bách Hoá Xanh Dĩ An']],
    ['EXC-002', 'TRIP-A', ['2:Nhà sách Phương Nam']],
  ])
})

test('events between two reads: position, ETA, new alerts, changed incidents and the end of the trip', () => {
  const point = (recordedAt: string) => ({ lat: 10.9, lng: 106.8, speedKmh: 50, heading: 90, recordedAt, source: 'SIMULATED' as const })
  const alert = { eventId: 'EV-000900', at: '2026-09-14T01:00:30.000Z', tripId: 'TRIP-A', stopId: 'STOP-03', stopNumber: 3, status: 'AT_RISK' as const, eta: '2026-09-14T03:00:00.000Z', deadline: '2026-09-14T03:10:00.000Z' }
  const first = { ...live('TRIP-A', [stop(3)], [exception('EXC-001', 'OPEN', '2026-09-14T00:50:00.000Z')]), location: point('2026-09-14T01:00:00.000Z'), alerts: [alert] }
  // lần đọc đầu: vị trí và ETA hiện có, không phát lại cảnh báo và sự cố đã có
  expect(monitoringEvents(undefined, first).map((event) => event.type)).toStrictEqual(['LocationUpdate', 'EtaUpdate'])
  expect(monitoringEvents(first, first)).toStrictEqual([])

  const second = {
    ...first,
    location: point('2026-09-14T01:00:30.000Z'),
    alerts: [alert, { ...alert, eventId: 'EV-000901', status: 'MISSED' as const }],
    exceptions: [exception('EXC-001', 'ESCALATED', '2026-09-14T00:50:00.000Z'), exception('EXC-002', 'OPEN', '2026-09-14T01:00:10.000Z')],
  }
  expect(monitoringEvents(first, second).map((event) => [event.type, 'alert' in event ? event.alert.eventId : 'exception' in event ? event.exception.id : ''])).toStrictEqual([
    ['LocationUpdate', ''], ['EtaRiskAlert', 'EV-000901'], ['ExceptionUpdate', 'EXC-001'], ['ExceptionUpdate', 'EXC-002'],
  ])
  expect(monitoringEvents(second, { ...second, stops: [], refreshMs: null }).map((event) => event.type)).toStrictEqual(['EtaUpdate', 'TripCompleted'])
})

test('subscribeTrip delivers the events of its trip only, until unsubscribed; a trip that leaves the fleet is completed', () => {
  const listener = vi.fn()
  const unsubscribe = subscribe('TRIP-A', listener)
  publish(live('TRIP-B', [stop(1)]))
  expect(listener).not.toHaveBeenCalled()
  publishFleet([live('TRIP-A', [stop(3)]), live('TRIP-B', [stop(1)])])
  expect(listener.mock.calls.map(([event]) => event.type)).toStrictEqual(['EtaUpdate'])
  publishFleet([live('TRIP-B', [stop(1)])])
  expect(listener.mock.calls.map(([event]) => event.type)).toStrictEqual(['EtaUpdate', 'EtaUpdate', 'TripCompleted'])
  // đã kết thúc: không phát lần nữa
  publishFleet([live('TRIP-B', [stop(1)])])
  expect(listener).toHaveBeenCalledTimes(3)
  unsubscribe()
  publish(live('TRIP-A', [stop(2), stop(3)]))
  expect(listener).toHaveBeenCalledTimes(3)
})
