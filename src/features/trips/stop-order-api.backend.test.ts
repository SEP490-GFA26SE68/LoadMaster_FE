import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { confirmStopOrder } from './stop-order-api'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

const CONFIRM = 'POST /api/trips/5/confirm-stop-order'
const answer = (over: Record<string, unknown> = {}) => ({
  tripId: 5,
  status: 'PLANNED',
  orderChanged: true,
  loadPlansMarkedStale: true,
  routeAvailable: true,
  stops: [
    { stopId: 31, stopSequence: 1, plannedArrival: '2027-01-05T09:30:00' },
    { stopId: 12, stopSequence: 2, plannedArrival: '2027-01-05T11:00:00' },
  ],
  warnings: [],
  ...over,
})

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('gửi mã số của mọi điểm theo thứ tự giao, đọc lại thứ tự và giờ đến theo giờ Việt Nam', async () => {
  const { calls } = stubBackend({ [CONFIRM]: { body: envelope(answer()) } })
  await expect(confirmStopOrder('5', ['31', '12'])).resolves.toEqual({
    orderChanged: true,
    loadPlansMarkedStale: true,
    routeAvailable: true,
    stops: [
      { stopId: '31', number: 1, plannedArrival: '2027-01-05T02:30:00.000Z' },
      { stopId: '12', number: 2, plannedArrival: '2027-01-05T04:00:00.000Z' },
    ],
    warnings: [],
  })
  expect(calls).toHaveLength(1)
  expect(calls[0]).toMatchObject({ method: 'POST', path: '/api/trips/5/confirm-stop-order', body: { stopIds: [31, 12] } })
})

test('không có tuyến: giờ đến là null (không điền 0), giữ đúng lý do của máy chủ', async () => {
  stubBackend({
    [CONFIRM]: {
      body: envelope(answer({
        routeAvailable: false,
        stops: [{ stopId: 31, stopSequence: 1, plannedArrival: null }, { stopId: 12, stopSequence: 2 }],
        warnings: ['MISSING_STOP_COORDINATES'],
      })),
    },
  })
  const result = await confirmStopOrder('5', ['31', '12'])
  expect(result.routeAvailable).toBe(false)
  expect(result.stops.map((stop) => stop.plannedArrival)).toEqual([null, null])
  expect(result.warnings).toEqual(['MISSING_STOP_COORDINATES'])
})

test('mã cảnh báo lạ gộp thành một ý chung, không đưa mã thô lên màn', async () => {
  stubBackend({ [CONFIRM]: { body: envelope(answer({ routeAvailable: false, warnings: ['ROUTE_SERVICE_UNAVAILABLE', 'QUOTA_X', 'QUOTA_Y', 7] })) } })
  expect((await confirmStopOrder('5', ['31', '12'])).warnings).toEqual(['ROUTE_SERVICE_UNAVAILABLE', 'OTHER'])
})

test('máy chủ trả thiếu trường: không tự nhận là đã đổi thứ tự hay có tuyến', async () => {
  stubBackend({ [CONFIRM]: { body: envelope({ tripId: 5, status: 'PLANNED' }) } })
  await expect(confirmStopOrder('5', ['31'])).resolves.toEqual({
    orderChanged: false,
    loadPlansMarkedStale: false,
    routeAvailable: false,
    stops: [],
    warnings: [],
  })
})

test('400 và 409 giữ mã nghiệp vụ của máy chủ', async () => {
  stubBackend({ [CONFIRM]: { status: 400, body: { success: false, code: 'STOP_ORDER_INVALID', message: 'x', data: null, errors: null } } })
  await expect(confirmStopOrder('5', ['31'])).rejects.toMatchObject({ code: 'STOP_ORDER_INVALID', status: 400 })
  stubBackend({ [CONFIRM]: { status: 409, body: { success: false, code: 'TRIP_NOT_EDITABLE', message: 'x', data: null, errors: null } } })
  await expect(confirmStopOrder('5', ['31'])).rejects.toMatchObject({ code: 'TRIP_NOT_EDITABLE', status: 409 })
})

test('máy chủ được chờ dịch vụ bản đồ: quá giới hạn mặc định 15 giây vẫn đợi, tới 30 giây mới báo hết giờ', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
  })))
  const failed = vi.fn()
  void confirmStopOrder('5', ['31']).catch(failed)
  await vi.advanceTimersByTimeAsync(29_000)
  expect(failed).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(2_000)
  expect(failed).toHaveBeenCalledWith(expect.objectContaining({ code: 'TIMEOUT' }))
})

test('mất mạng là NETWORK_ERROR, không thành kết quả rỗng', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
  await expect(confirmStopOrder('5', ['31'])).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
})
