import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { actionCardOf } from '../assistant-proposal'
import type { ActionProposalDto } from '../assistant-dto'
import { approveLoadPlan, approveRoutePlan, optimizeTripRoute, ROUTE_OPTIMIZE_TIMEOUT_MS } from './card-actions-api'
import { CARD_EXECUTORS } from './card-executors'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['assistant']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'assistant',
}))

/**
 * Lời gọi của thẻ một việc ở `card-actions-api.ts`. Tối ưu tuyến POST nhận job rồi poll; POST treo thì hết giờ mặc định 15 giây của client.
 * Hai việc duyệt không đọc thân trả về: thân phương án xếp hàng lớn, đọc sai dạng sau khi đã duyệt không được thành "lỗi".
 */
beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const card = (patch: Record<string, unknown>) =>
  actionCardOf({ id: 'k_1', tripId: 14, tripCode: 'TRIP-2026-1101', backToDraft: false, ...patch } as unknown as ActionProposalDto)

/** `fetch` không bao giờ trả lời: chỉ kết thúc khi lượt gọi bị huỷ (hết giờ). `aborted` đếm lượt bị huỷ. */
function hangingBackend() {
  const state = { aborted: 0, started: 0, path: '', method: '', body: undefined as unknown }
  vi.stubGlobal('fetch', (input: string, init: RequestInit = {}) => {
    state.started += 1
    state.path = new URL(input).pathname
    state.method = init.method ?? 'GET'
    state.body = init.body
    return new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => {
        state.aborted += 1
        reject(new DOMException('aborted', 'AbortError'))
      })
    })
  })
  return state
}

test('the route optimization POST uses the 15 second client wait, then polls the job', async () => {
  vi.useFakeTimers()
  const backend = hangingBackend()
  const result = optimizeTripRoute('14').then(() => 'ok', (error: unknown) => error)

  await vi.advanceTimersByTimeAsync(14_000)
  expect(backend.started).toBe(1)
  expect(backend.aborted).toBe(0)
  await vi.advanceTimersByTimeAsync(1_001)
  expect(backend.aborted).toBe(1)
  expect(await result).toMatchObject({ code: 'TIMEOUT' })
  expect(ROUTE_OPTIMIZE_TIMEOUT_MS).toBe(15 * 60 * 1000)
  expect(backend.method).toBe('POST')
  expect(backend.path).toBe('/api/trips/14/optimize-route')
  expect(backend.body).toBeUndefined()
})

test('the OPTIMIZE_ROUTE job of a card times out with the client wait too', async () => {
  vi.useFakeTimers()
  const backend = hangingBackend()
  const outcome = CARD_EXECUTORS.OPTIMIZE_ROUTE?.(card({ type: 'OPTIMIZE_ROUTE' })!, { client: new QueryClient() })

  await vi.advanceTimersByTimeAsync(14_000)
  expect(backend.aborted).toBe(0)
  await vi.advanceTimersByTimeAsync(1_001)
  expect(backend.aborted).toBe(1)
  expect(await outcome).toMatchObject({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'TIMEOUT' }] })
})

test('the route optimization polls until the job completes', async () => {
  const { calls } = stubBackend({
    'POST /api/trips/14/optimize-route': { body: envelope({ jobUuid: 'route-job-1', status: 'PENDING' }) },
    'GET /api/trips/route-optimization-jobs/route-job-1': { body: envelope({ jobUuid: 'route-job-1', status: 'COMPLETED', runId: 'run-1', failureCode: null, nextAttemptAt: null, attemptCount: 0 }) },
  })

  await expect(optimizeTripRoute('14')).resolves.toBeUndefined()
  expect(calls.map((call) => `${call.method} ${call.path}`)).toStrictEqual([
    'POST /api/trips/14/optimize-route',
    'GET /api/trips/route-optimization-jobs/route-job-1',
  ])
})

test('the trip id is part of the path as one segment', async () => {
  const { calls } = stubBackend({ 'POST /api/trips/a%2Fb/optimize-route': { body: envelope(null) } })

  await optimizeTripRoute('a/b')

  expect(calls[0]?.path).toBe('/api/trips/a%2Fb/optimize-route')
})

test('the route approval is one POST to the route plan', async () => {
  const { calls } = stubBackend({ 'POST /api/route-plans/91/approve': { body: envelope(null) } })

  await approveRoutePlan('91')

  expect(calls.map((call) => `${call.method} ${call.path}`)).toStrictEqual(['POST /api/route-plans/91/approve'])
})

test('the plan approval is one POST to the load plan, and it does not read the body', async () => {
  const { calls } = stubBackend({ 'POST /api/load-plans/7/approve': { body: envelope({ id: 7, placements: 'not a list', unplaced: 5 }) } })

  await expect(approveLoadPlan('7')).resolves.toBeUndefined()
  expect(calls.map((call) => `${call.method} ${call.path}`)).toStrictEqual(['POST /api/load-plans/7/approve'])
})

/**
 * Duyệt xong mà thân trả về sai dạng thì thẻ vẫn nói "đã duyệt" — không `FAILED` — và vẫn đánh dấu cũ các truy vấn của chuyến và bảng điều khiển.
 */
test('the APPROVE_PLAN job is DONE after a successful approval whose body is malformed, and it still marks the screens old', async () => {
  stubBackend({ 'POST /api/load-plans/7/approve': { body: envelope({ id: 7, placements: 'not a list', unplaced: 5 }) } })
  const client = new QueryClient()
  client.setQueryData(['trips', '14', 'backend-header'], {})
  client.setQueryData(['dashboard', 'summary'], {})

  const outcome = await CARD_EXECUTORS.APPROVE_PLAN?.(card({ type: 'APPROVE_PLAN', target: { loadPlanId: 7 } })!, { client })

  expect(outcome).toStrictEqual({ status: 'DONE', okCount: 1, failures: [] })
  expect(client.getQueryState(['trips', '14', 'backend-header'])?.isInvalidated).toBe(true)
  expect(client.getQueryState(['dashboard', 'summary'])?.isInvalidated).toBe(true)
})

test('the APPROVE_PLAN job refused by the server is FAILED with the code, and still marks the screens old', async () => {
  stubBackend({ 'POST /api/load-plans/7/approve': { status: 409, body: { success: false, code: 'PLAN_STALE', message: 'x' } } })
  const client = new QueryClient()
  client.setQueryData(['trips', '14', 'backend-header'], {})

  const outcome = await CARD_EXECUTORS.APPROVE_PLAN?.(card({ type: 'APPROVE_PLAN', target: { loadPlanId: 7 } })!, { client })

  expect(outcome).toMatchObject({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'PLAN_STALE' }] })
  expect(client.getQueryState(['trips', '14', 'backend-header'])?.isInvalidated).toBe(true)
})
