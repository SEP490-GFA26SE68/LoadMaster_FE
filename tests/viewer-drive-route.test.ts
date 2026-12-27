import { describe, expect, test } from 'vitest'
import { routeEta } from '@/domain/routing'
import { driveRoute, mockRouteLegs, type RouteLeg } from '@/features/viewer3d/drive/drive-route'
import { createMockDb } from '@/lib/mock-db'

const leg = (stopId: string, km: number, seconds: number): RouteLeg => ({ stopId, km, seconds })
const tripStops = [{ number: 1, id: 'A' }, { number: 2, id: 'B' }, { number: 3, id: 'C' }]
const legs = [leg('A', 12.4, 900), leg('B', 5, 420), leg('C', 8.6, 700)]
const driving = (...numbers: number[]) => numbers.map((stopNumber) => ({ stopNumber }))

describe('quãng đường của từng chặng', () => {
  test('tuyến khớp thứ tự điểm: mỗi chặng lấy đúng đoạn tới điểm của nó', () => {
    expect(driveRoute(driving(1, 2, 3), tripStops, legs)).toEqual({
      status: 'ready', legs: [{ km: 12.4, seconds: 900 }, { km: 5, seconds: 420 }, { km: 8.6, seconds: 700 }],
    })
  })

  test('điểm không có hàng thì xe vẫn đi ngang: chặng tới điểm kế cộng cả đoạn qua điểm đó', () => {
    expect(driveRoute(driving(1, 3), tripStops, legs)).toEqual({
      status: 'ready', legs: [{ km: 12.4, seconds: 900 }, { km: 13.6, seconds: 1120 }],
    })
    // Điểm cuối không có hàng: chuyến chạy giả định dừng ở điểm có hàng cuối cùng, đoạn sau không thuộc chặng nào
    expect(driveRoute(driving(1, 2), tripStops, legs)).toEqual({ status: 'ready', legs: [{ km: 12.4, seconds: 900 }, { km: 5, seconds: 420 }] })
  })

  test('chuyến chưa tối ưu tuyến', () => {
    expect(driveRoute(driving(1, 2), tripStops, null)).toEqual({ status: 'missing' })
    expect(driveRoute(driving(1, 2), tripStops, [])).toEqual({ status: 'missing' })
  })

  test.each([
    ['tuyến đi theo thứ tự khác', [legs[1]!, legs[0]!, legs[2]!], tripStops],
    ['tuyến thiếu một điểm của chuyến', legs.slice(0, 2), tripStops],
    ['tuyến có điểm chuyến không còn', [...legs, leg('D', 3, 200)], tripStops],
    ['điểm của phương án không có trong chuyến', legs.slice(0, 2), tripStops.slice(0, 2)],
  ])('%s: bỏ số của cả chuyến, không ghép tạm', (_name, route, stops) => {
    expect(driveRoute(driving(1, 2, 3), stops, route)).toEqual({ status: 'mismatch' })
  })

  test('thứ tự điểm của chuyến theo số điểm, không theo chỗ đứng trong danh sách', () => {
    expect(driveRoute(driving(1, 2, 3), [...tripStops].reverse(), legs).status).toBe('ready')
  })
})

describe('tuyến của kho mẫu', () => {
  test('cộng các chặng ra đúng tổng của tuyến đã tối ưu', async () => {
    const trip = await createMockDb().getTrip('TRIP-2026-0914')
    const route = mockRouteLegs(trip)!
    expect(route.map(({ stopId }) => stopId)).toEqual(trip.stops.map(({ id }) => id))
    const eta = routeEta({
      depot: trip.depot, departureTime: trip.departureAt,
      stops: trip.stops.map((stop) => ({ stopId: stop.id, location: { lat: stop.lat!, lng: stop.lng! } })),
    }, trip.stops.map(({ id }) => id))
    expect(Math.round(route.reduce((sum, { km }) => sum + km, 0) * 10) / 10).toBe(eta.totalKm)
    // Tổng của tuyến gồm 15 phút dừng ở mỗi điểm và giờ nghỉ bắt buộc; các chặng ở đây chỉ là lúc bánh xe lăn
    const drivingMinutes = eta.totalMinutes - 15 * trip.stops.length - (eta.restMinutes ?? 0)
    expect(Math.abs(route.reduce((sum, { seconds }) => sum + seconds, 0) / 60 - drivingMinutes)).toBeLessThan(1)
  })

  test('chuyến chưa bấm "Tối ưu tuyến" thì không có chặng nào', async () => {
    const trip = await createMockDb().getTrip('TRIP-2026-0914')
    expect(mockRouteLegs({ ...trip, routePlan: undefined })).toBeNull()
  })
})
