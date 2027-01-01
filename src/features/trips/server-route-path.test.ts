import { expect, test } from 'vitest'
import { encodePolyline } from '@/components/map/polyline'
import { serverRoutePath } from './server-route-path'
import type { BackendRouteLeg } from './trips-backend-api'

/** Đường vẽ của tuyến đang lưu ở Chi tiết chuyến máy chủ: mọi chặng phải có đường đọc được, không thì bản đồ nối thẳng. */

const DEPOT = { lat: 10.9, lng: 106.8 }
const FIRST = { lat: 10.95, lng: 106.85 }
const SECOND = { lat: 11, lng: 106.9 }

const leg = (legSequence: number, polyline: string | null): BackendRouteLeg => ({
  id: legSequence, routePlanId: 1, legSequence, startStopId: null, endStopId: legSequence, distanceMeters: 1000, durationSeconds: 60, polyline,
})

test('nối các chặng theo thứ tự đi, điểm nối giữa hai chặng chỉ có một lần', () => {
  const path = serverRoutePath([leg(2, encodePolyline([FIRST, SECOND])), leg(1, encodePolyline([DEPOT, FIRST]))])

  expect(path).toStrictEqual([DEPOT, FIRST, SECOND])
})

test.each([
  ['chuyến chưa có tuyến', null],
  ['tuyến không có chặng nào', []],
  ['một chặng thiếu đường', [leg(1, encodePolyline([DEPOT, FIRST])), leg(2, null)]],
  ['một chặng có đường hỏng', [leg(1, encodePolyline([DEPOT, FIRST])), leg(2, '')]],
  ['chuỗi đường không đọc được', [leg(1, ' ')]],
] as const)('%s: không vẽ đường nào', (_name, legs) => {
  expect(serverRoutePath(legs as readonly BackendRouteLeg[] | null)).toBeUndefined()
})
