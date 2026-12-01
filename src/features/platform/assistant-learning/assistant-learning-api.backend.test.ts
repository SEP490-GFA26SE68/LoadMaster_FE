import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend, type FakeCall } from '@/test/fake-backend'
import type { KnowledgeItemDto } from './assistant-learning-dto'
import {
  approveKnowledge,
  createKnowledge,
  draftFromWeakSignals,
  fetchEvalCases,
  fetchKnowledgeList,
  fetchLearningSignals,
  rejectKnowledge,
  retireKnowledge,
  tryKnowledge,
  updateKnowledge,
} from './assistant-learning-api'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['assistant']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'assistant',
}))

/**
 * Lớp mạng của màn Lumo học: mọi đường dẫn dưới `/api/assistant/learning`, token của người dùng. Thân đọc chặt (mục lạ bị bỏ, kênh `APP` không
 * mang câu trả lời); duyệt và sửa gửi lại **y nguyên** `updatedAt` của bản người dùng đã đọc; các lệnh ghi không đọc thân trả về.
 */
const BASE = '/api/assistant/learning'

const item = (extra: Partial<KnowledgeItemDto> = {}): KnowledgeItemDto => ({
  id: 7,
  status: 'DRAFT',
  audience: 'PUBLIC',
  title: 'Giá gói Pro',
  body: 'Gói Pro 3.500.000 đ mỗi tháng.',
  evalQuestion: null,
  evalExpect: null,
  sourceCount: 2,
  createdAt: '2026-11-28T03:00:00Z',
  decidedAt: null,
  updatedAt: '2026-11-29T03:00:00.123456Z',
  ...extra,
})

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('the signals ask for the last 14 days and keep the counts and the weak rows the server sent', async () => {
  const { calls } = stubBackend({
    [`GET ${BASE}/signals`]: {
      body: envelope({
        days: 14, turns: 120, up: 30, down: 6, failures: 3, handoffs: 2, cardsConfirmed: 9, cardsDismissed: 4,
        weak: [
          { question: 'Gói Pro giá bao nhiêu?', reply: 'Mình chưa rõ.', kind: 'DOWN', reason: 'WRONG', at: '2026-11-29T10:00:00+07:00', channel: 'PUBLIC' },
          { question: 'Chuyến của tôi đâu?', reply: null, kind: 'HANDOFF', reason: null, at: '2026-11-29T09:00:00+07:00', channel: 'APP' },
        ],
      }),
    },
  })

  const signals = await fetchLearningSignals()

  expect(calls.map(({ method, path, query }) => [method, path, query])).toStrictEqual([['GET', `${BASE}/signals`, { days: '14' }]])
  expect(signals).toMatchObject({ days: 14, turns: 120, up: 30, down: 6, failures: 3, handoffs: 2, cardsConfirmed: 9, cardsDismissed: 4 })
  expect(signals.weak).toStrictEqual([
    { question: 'Gói Pro giá bao nhiêu?', reply: 'Mình chưa rõ.', kind: 'DOWN', reason: 'WRONG', at: '2026-11-29T10:00:00+07:00', channel: 'PUBLIC' },
    { question: 'Chuyến của tôi đâu?', reply: null, kind: 'HANDOFF', reason: null, at: '2026-11-29T09:00:00+07:00', channel: 'APP' },
  ])
})

test('a reply on the APP channel is never read, even if the server sends one; unknown kinds and reasons become null; rows without a question are dropped', async () => {
  stubBackend({
    [`GET ${BASE}/signals`]: {
      body: envelope({
        days: 14, turns: 1, up: 0, down: 0, failures: 0, handoffs: 0, cardsConfirmed: 0, cardsDismissed: 0,
        weak: [
          { question: 'Cho tôi xem lô hàng của công ty A', reply: 'Công ty A có 3 lô hàng', kind: 'DOWN', reason: 'WRONG', at: '2026-11-29T10:00:00+07:00', channel: 'APP' },
          { question: 'Câu lạ', reply: 'Trả lời', kind: 'NEW_KIND', reason: 'NEW_REASON', at: '2026-11-29T09:00:00+07:00', channel: 'PUBLIC' },
          { question: '', reply: 'x', kind: 'DOWN', reason: null, at: '2026-11-29T08:00:00+07:00', channel: 'PUBLIC' },
          null,
        ],
      }),
    },
  })

  const { weak } = await fetchLearningSignals()

  expect(weak).toStrictEqual([
    { question: 'Cho tôi xem lô hàng của công ty A', reply: null, kind: 'DOWN', reason: 'WRONG', at: '2026-11-29T10:00:00+07:00', channel: 'APP' },
    { question: 'Câu lạ', reply: 'Trả lời', kind: null, reason: null, at: '2026-11-29T09:00:00+07:00', channel: 'PUBLIC' },
  ])
})

/** Máy chủ giả của danh sách: lọc theo `status`, mới đổi nhất trước, tối đa 200 mục như máy chủ thật. */
function knowledgeServer(rows: readonly unknown[]) {
  const stamp = (row: unknown) => Date.parse((row as KnowledgeItemDto).updatedAt)
  return (call: FakeCall) => ({
    body: envelope(
      rows
        .filter((row) => call.query.status === undefined || (row as KnowledgeItemDto).status === call.query.status)
        .toSorted((a, b) => stamp(b) - stamp(a))
        .slice(0, 200),
    ),
  })
}

test('the knowledge list reads each status on its own and drops items it cannot act on, keeping updatedAt exactly as sent', async () => {
  const { calls } = stubBackend({
    [`GET ${BASE}/knowledge`]: knowledgeServer([
      item(),
      item({ id: 8, status: 'RETIRED', audience: 'APP', evalQuestion: 'Giá Pro?', evalExpect: 'Nói 3.500.000 đ', decidedAt: '2026-11-29T05:00:00Z' }),
      item({ id: 10, audience: 'MARS' }),
      { ...item({ id: 11 }), updatedAt: 12345 },
    ]),
  })

  const { items, capped } = await fetchKnowledgeList()

  // Mỗi trạng thái một lần đọc: một lần đọc chung bị cắt ở 200 mục mới nhất và làm rơi mục đã duyệt cũ
  expect(calls.map(({ method, path, query }) => [method, path, query.status]).toSorted()).toStrictEqual(
    ['APPROVED', 'DRAFT', 'REJECTED', 'RETIRED'].map((status) => ['GET', `${BASE}/knowledge`, status]),
  )
  expect(items.map(({ id, status, audience }) => [id, status, audience])).toStrictEqual([[7, 'DRAFT', 'PUBLIC'], [8, 'RETIRED', 'APP']])
  expect(items[0]?.updatedAt).toBe('2026-11-29T03:00:00.123456Z')
  expect(items[1]).toMatchObject({ evalQuestion: 'Giá Pro?', evalExpect: 'Nói 3.500.000 đ', decidedAt: '2026-11-29T05:00:00Z' })
  expect(capped).toStrictEqual([])
})

test('the removed list merges the rejected and the retired entries, newest first', async () => {
  stubBackend({
    [`GET ${BASE}/knowledge`]: knowledgeServer([
      item({ id: 1, status: 'REJECTED', updatedAt: '2026-11-10T00:00:00Z' }),
      item({ id: 2, status: 'RETIRED', updatedAt: '2026-11-12T00:00:00Z' }),
      item({ id: 3, status: 'REJECTED', updatedAt: '2026-11-14T00:00:00Z' }),
      item({ id: 4, status: 'RETIRED', updatedAt: '2026-11-11T00:00:00Z' }),
    ]),
  })

  const { items } = await fetchKnowledgeList()

  expect(items.map(({ id }) => id)).toStrictEqual([3, 2, 4, 1])
})

test('a list that comes back with 200 rows is marked capped, one with 199 is not, and a capped removed tab keeps the newest 200 of its two lists', async () => {
  const rows = (status: string, count: number, firstId: number, day: number) =>
    Array.from({ length: count }, (_, index) => item({ id: firstId + index, status, updatedAt: new Date(Date.UTC(2026, 10, day, 0, 0, index)).toISOString() }))
  stubBackend({
    [`GET ${BASE}/knowledge`]: knowledgeServer([
      ...rows('DRAFT', 199, 1000, 1),
      ...rows('APPROVED', 200, 2000, 2),
      ...rows('REJECTED', 200, 3000, 3),
      ...rows('RETIRED', 30, 4000, 4),
    ]),
  })

  const { items, capped } = await fetchKnowledgeList()

  expect(capped).toStrictEqual(['approved', 'removed'])
  expect(items.filter((row) => row.status === 'DRAFT')).toHaveLength(199)
  expect(items.filter((row) => row.status === 'APPROVED')).toHaveLength(200)
  // Tab Đã gỡ: 30 mục đã gỡ (mới hơn) cộng 170 mục đã bỏ mới nhất — đúng 200 mục mới nhất của cả hai danh sách
  const removed = items.filter((row) => row.status === 'REJECTED' || row.status === 'RETIRED')
  expect(removed).toHaveLength(200)
  expect(removed.filter((row) => row.status === 'RETIRED')).toHaveLength(30)
  expect(removed.filter((row) => row.status === 'REJECTED')).toHaveLength(170)
})

test('creating sends the fields, and the eval fields only when they are filled', async () => {
  const { calls } = stubBackend({ [`POST ${BASE}/knowledge`]: { body: envelope(item()) } })

  await createKnowledge({ audience: 'PUBLIC', title: 'Giá gói Pro', body: 'Gói Pro 3.500.000 đ mỗi tháng.', evalQuestion: '', evalExpect: '' })
  await createKnowledge({ audience: 'APP', title: 'Duyệt phương án', body: 'Bấm Duyệt ở màn Planner.', evalQuestion: 'Duyệt phương án ở đâu?', evalExpect: 'Nói màn Planner' })

  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toStrictEqual([
    { method: 'POST', path: `${BASE}/knowledge`, body: { audience: 'PUBLIC', title: 'Giá gói Pro', body: 'Gói Pro 3.500.000 đ mỗi tháng.' } },
    {
      method: 'POST',
      path: `${BASE}/knowledge`,
      body: { audience: 'APP', title: 'Duyệt phương án', body: 'Bấm Duyệt ở màn Planner.', evalQuestion: 'Duyệt phương án ở đâu?', evalExpect: 'Nói màn Planner' },
    },
  ])
})

test('editing is a PUT with the typed fields and the updatedAt of the version that was opened, unchanged', async () => {
  const { calls } = stubBackend({ [`PUT ${BASE}/knowledge/7`]: { body: envelope(item()) } })

  await updateKnowledge(7, { audience: 'PUBLIC', title: ' Giá gói Pro mới', body: 'Gói Pro 3.800.000 đ.', evalQuestion: '', evalExpect: '' }, '2026-11-29T03:00:00.123456Z')

  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toStrictEqual([
    { method: 'PUT', path: `${BASE}/knowledge/7`, body: { audience: 'PUBLIC', title: ' Giá gói Pro mới', body: 'Gói Pro 3.800.000 đ.', updatedAt: '2026-11-29T03:00:00.123456Z' } },
  ])
})

test('approving sends only the updatedAt exactly as received; rejecting and retiring send no body', async () => {
  const { calls } = stubBackend({
    [`POST ${BASE}/knowledge/7/approve`]: { body: envelope(item({ status: 'APPROVED' })) },
    [`POST ${BASE}/knowledge/7/reject`]: { body: envelope(item({ status: 'REJECTED' })) },
    [`POST ${BASE}/knowledge/7/retire`]: { body: envelope(item({ status: 'RETIRED' })) },
  })

  await approveKnowledge(7, '2026-11-29T03:00:00.123456Z')
  await rejectKnowledge(7)
  await retireKnowledge(7)

  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toStrictEqual([
    { method: 'POST', path: `${BASE}/knowledge/7/approve`, body: { updatedAt: '2026-11-29T03:00:00.123456Z' } },
    { method: 'POST', path: `${BASE}/knowledge/7/reject`, body: undefined },
    { method: 'POST', path: `${BASE}/knowledge/7/retire`, body: undefined },
  ])
})

test('a write whose reply body is not readable is still a success: the server did the work', async () => {
  stubBackend({ [`POST ${BASE}/knowledge/7/approve`]: { body: envelope('không phải mục') } })

  await expect(approveKnowledge(7, '2026-11-29T03:00:00Z')).resolves.toBeUndefined()
})

test('drafting asks for the 14 days and returns the drafts the server made', async () => {
  const { calls } = stubBackend({ [`POST ${BASE}/drafts`]: { body: envelope({ created: [item({ id: 21 }), item({ id: 22 })] }) } })

  const created = await draftFromWeakSignals()

  expect(created.map(({ id }) => id)).toStrictEqual([21, 22])
  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toStrictEqual([{ method: 'POST', path: `${BASE}/drafts`, body: { days: 14 } }])
})

test('trying an entry sends the question and returns the reply as plain text', async () => {
  const { calls } = stubBackend({ [`POST ${BASE}/knowledge/7/try`]: { body: envelope({ reply: 'Gói Pro <b>3.500.000 đ</b> [xem](https://x.test)' }) } })

  await expect(tryKnowledge(7, 'Gói Pro giá bao nhiêu?')).resolves.toBe('Gói Pro <b>3.500.000 đ</b> [xem](https://x.test)')
  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toStrictEqual([{ method: 'POST', path: `${BASE}/knowledge/7/try`, body: { question: 'Gói Pro giá bao nhiêu?' } }])
})

test('the eval cases are read as the server sent them', async () => {
  stubBackend({
    [`GET ${BASE}/eval-cases`]: { body: envelope([{ question: 'Giá Pro?', expect: 'Nói 3.500.000 đ', audience: 'PUBLIC', title: 'Giá gói Pro' }]) },
  })

  await expect(fetchEvalCases()).resolves.toStrictEqual([{ question: 'Giá Pro?', expect: 'Nói 3.500.000 đ', audience: 'PUBLIC', title: 'Giá gói Pro' }])
})

/** Một `fetch` chờ mãi tới khi lượt gọi bị huỷ (hết giờ của client): để đo client chờ bao lâu. */
function hangingFetch() {
  const state = { aborted: false }
  vi.stubGlobal('fetch', (_input: string, init: RequestInit = {}) => new Promise<Response>((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => {
      state.aborted = true
      reject(new DOMException('aborted', 'AbortError'))
    })
  }))
  return state
}

test.each([
  ['drafting', () => draftFromWeakSignals()],
  ['trying', () => tryKnowledge(7, 'Gói Pro giá bao nhiêu?')],
])('%s waits up to 95 seconds for the model, then gives up with TIMEOUT', async (_name, call) => {
  vi.useFakeTimers()
  const state = hangingFetch()

  const result = call().then(() => null, (error: unknown) => error)
  await vi.advanceTimersByTimeAsync(94_000)
  expect(state.aborted).toBe(false)
  await vi.advanceTimersByTimeAsync(1_000)

  expect(state.aborted).toBe(true)
  expect(await result).toMatchObject({ code: 'TIMEOUT' })
})

test('a request without the model (the list) keeps the short default limit of the client', async () => {
  vi.useFakeTimers()
  const state = hangingFetch()

  const result = fetchKnowledgeList().then(() => null, (error: unknown) => error)
  await vi.advanceTimersByTimeAsync(15_000)

  expect(state.aborted).toBe(true)
  expect(await result).toMatchObject({ code: 'TIMEOUT' })
})
