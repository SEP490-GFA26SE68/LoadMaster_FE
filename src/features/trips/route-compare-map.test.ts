import { expect, test } from 'vitest'
import { encodePolyline } from '@/components/map/polyline'
import { routeCompareDepot, routeCompareMapStops, routeComparePath } from './route-compare-map'
import type { RouteLegDto } from './route-plan-api'
import type { TripDetailApiResponse, TripStopApiResponse } from './trips-backend-api'

const trip = (extra: Partial<TripDetailApiResponse> = {}): TripDetailApiResponse => ({
  id: 42, tripCode: 'TRIP-42', tripName: 'Tuyến Long Bình', companyId: 1, vehicleId: 7, vehicleName: 'Xe 1',
  licensePlate: '51C-123.45', driverId: null, driverName: null, createdByDispatcherId: 1,
  departureTime: '2026-12-13T08:00:00', originName: 'Kho Long Bình', originAddress: null,
  originLatitude: 10.93, originLongitude: 106.87, status: 'DRAFT', createdAt: '2026-12-13T07:00:00',
  ...extra,
})

const stop = (id: number, sequence: number, extra: Partial<TripStopApiResponse> = {}): TripStopApiResponse => ({
  id, tripId: 42, deliveryRequirementId: id, stopSequence: sequence, stopName: `Điểm ${id}`,
  address: null, latitude: 10.9 + id * 0.01, longitude: 106.8 + id * 0.01, status: 'PENDING',
  plannedArrival: null, actualArrival: null, deadline: null, ...extra,
})

test('kho chỉ khi có toạ độ hữu hạn', () => {
  expect(routeCompareDepot(trip())?.name).toBe('Kho Long Bình')
  expect(routeCompareDepot(trip({ originLatitude: null, originLongitude: null }))).toBeUndefined()
  expect(routeCompareDepot(trip({ originLatitude: Number.NaN }))).toBeUndefined()
})

test('điểm theo orderedStops của phương án, số mốc là thứ tự thăm', () => {
  const stops = [stop(115, 1), stop(116, 2), stop(117, 3)]
  expect(routeCompareMapStops(stops, [117, 115, 116]).map((item) => [item.id, item.number, item.name])).toEqual([
    ['117', 1, 'Điểm 117'],
    ['115', 2, 'Điểm 115'],
    ['116', 3, 'Điểm 116'],
  ])
})

test('không có orderedStops thì theo stopSequence; bỏ điểm thiếu toạ độ', () => {
  const stops = [stop(2, 2), stop(1, 1, { latitude: null, longitude: null }), stop(3, 3)]
  expect(routeCompareMapStops(stops, null).map((item) => item.id)).toEqual(['2', '3'])
  expect(routeCompareMapStops(stops, [1, 3]).map((item) => item.id)).toEqual(['3'])
})

test('đường vẽ theo polyline các chặng đã sắp sequence; thiếu thì undefined', () => {
  const depot = { lat: 10.93, lng: 106.87 }
  const a = { lat: 10.95, lng: 106.82 }
  const b = { lat: 10.9, lng: 106.76 }
  const bend = { lat: 10.94, lng: 106.85 }
  const legs: RouteLegDto[] = [
    { id: 2, legSequence: 2, endStopId: 2, distanceMeters: 1, durationSeconds: 1, polyline: encodePolyline([a, b]) },
    { id: 1, legSequence: 1, endStopId: 1, distanceMeters: 1, durationSeconds: 1, polyline: encodePolyline([depot, bend, a]) },
  ]
  const path = routeComparePath(legs)
  expect(path?.some((point) => Math.abs(point.lat - bend.lat) < 1e-5 && Math.abs(point.lng - bend.lng) < 1e-5)).toBe(true)
  expect(routeComparePath([])).toBeUndefined()
  expect(routeComparePath([{ ...legs[0]!, polyline: null }])).toBeUndefined()
})
