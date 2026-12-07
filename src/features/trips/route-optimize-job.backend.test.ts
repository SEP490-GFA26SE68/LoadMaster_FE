import { beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { runRouteOptimization } from './route-optimize-job'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

const JOB = 'f0c1a2b3-0000-4000-8000-000000000001'
const noWait = { sleep: () => Promise.resolve() }

/** Máy chủ trả lần lượt từng trạng thái job ở mỗi lần đọc. */
function jobBackend(states: Record<string, unknown>[]) {
  let read = 0
  return stubBackend({
    'POST /api/trips/14/optimize-route': { status: 202, body: envelope({ jobUuid: JOB, status: 'PENDING', messageCode: 'ACCEPTED' }) },
    [`GET /api/trips/route-optimization-jobs/${JOB}`]: () => ({ body: envelope({ jobUuid: JOB, ...states[Math.min(read++, states.length - 1)] }) }),
  })
}

test('máy chủ nhận việc rồi chạy nền: đọc lại job tới khi xong', async () => {
  const { calls } = jobBackend([{ status: 'RUNNING' }, { status: 'RETRY', failureCode: 'GOONG_UNAVAILABLE' }, { status: 'COMPLETED', runId: 'run-1' }])

  await expect(runRouteOptimization('14', noWait)).resolves.toBeUndefined()
  expect(calls.map((call) => `${call.method} ${call.path}`)).toStrictEqual([
    'POST /api/trips/14/optimize-route',
    `GET /api/trips/route-optimization-jobs/${JOB}`,
    `GET /api/trips/route-optimization-jobs/${JOB}`,
    `GET /api/trips/route-optimization-jobs/${JOB}`,
  ])
})

test('job thất bại ném mã của máy chủ; mã sai dạng thành mã chung', async () => {
  jobBackend([{ status: 'FAILED', failureCode: 'MISSING_STOP_COORDINATES' }])
  await expect(runRouteOptimization('14', noWait)).rejects.toMatchObject({ code: 'MISSING_STOP_COORDINATES', status: 422 })

  jobBackend([{ status: 'FAILED', failureCode: '<b>lỗi</b>' }])
  await expect(runRouteOptimization('14', noWait)).rejects.toMatchObject({ code: 'ROUTE_OPTIMIZATION_FAILED' })
})

test('điểm giao đổi trong lúc chờ thì job bị huỷ', async () => {
  jobBackend([{ status: 'CANCELLED' }])
  await expect(runRouteOptimization('14', noWait)).rejects.toMatchObject({ code: 'ROUTE_OPTIMIZATION_CANCELLED' })
})

test('quá thời gian chờ mà job chưa xong: nói máy chủ vẫn đang làm, không gọi thêm', async () => {
  let clock = 0
  const { calls } = jobBackend([{ status: 'RETRY', failureCode: 'GOONG_UNAVAILABLE' }])
  const sleep = (ms: number) => {
    clock += ms
    return Promise.resolve()
  }

  await expect(runRouteOptimization('14', { waitMs: 5_000, pollMs: 2_000, sleep, now: () => clock })).rejects.toMatchObject({ code: 'ROUTE_OPTIMIZATION_STILL_RUNNING' })
  // 0 → 2 → 4 → 6 giây: ba lần đọc rồi dừng ở mốc 6 giây (quá 5 giây)
  expect(calls).toHaveLength(1 + 3)
  await expect(runRouteOptimization('14', { waitMs: 0, timeoutCode: 'TIMEOUT', sleep, now: () => clock })).rejects.toMatchObject({ code: 'TIMEOUT' })
})

test('máy chủ cũ trả ba phương án ngay (không có mã job) thì xong luôn', async () => {
  const { calls } = stubBackend({ 'POST /api/trips/14/optimize-route': { body: envelope({ runId: 'run-1', plans: [] }) } })
  await expect(runRouteOptimization('14', noWait)).resolves.toBeUndefined()
  expect(calls).toHaveLength(1)
})
