import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { askAssistant, isLearningUnavailable, sendFeedback, type AssistantAskContext } from './assistant-api'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['assistant']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'assistant',
}))

/**
 * Đánh giá câu trả lời của Lumo: `replyId` của máy chủ đi theo câu trả lời (`AssistantReply`), và `sendFeedback` gửi `{ conversationId, replyId, rating, reason? }` tới
 * `POST /api/assistant/feedback` (người đã đăng nhập, token của họ) hay `POST /api/assistant/public/feedback` (khách, kèm `guestKey`, **không token** kể cả khi đang
 * đăng nhập). Chỉ enum và mã — không có ô ghi chú. Lỗi ném ra nguyên cho nơi gọi; `isLearningUnavailable` nhận ra đúng 503 `ASSISTANT_LEARNING_UNAVAILABLE`.
 */
const GUEST_KEY = 'k'.repeat(32)
const PUBLIC: AssistantAskContext = { surface: 'public', locale: 'vi', conversationId: null, guestKey: GUEST_KEY }
const APP: AssistantAskContext = { surface: 'app', locale: 'vi', conversationId: null, guestKey: null }

const model = (extra: Record<string, unknown> = {}) =>
  envelope({ conversationId: 'c_1', reply: 'Gói Pro giá 3.500.000 đ mỗi tháng.', uiActions: [], links: [], handoff: { offered: false, ticketCode: null }, ...extra })

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test.each([
  ['an id', { replyId: 'r_9' }, 'r_9'],
  ['no key (an older server)', {}, null],
  ['null', { replyId: null }, null],
  ['an empty string', { replyId: '' }, null],
])('the reply carries the replyId of the server: %s', async (_name, extra, replyId) => {
  stubBackend({ 'POST /api/assistant/messages': { body: model(extra) } })

  await expect(askAssistant({ question: 'Gói Pro giá bao nhiêu?' }, APP)).resolves.toMatchObject({ kind: 'text', conversationId: 'c_1', replyId })
})

test('the public reply carries it as well', async () => {
  stubBackend({ 'POST /api/assistant/public/messages': { body: model({ replyId: 'r_2' }) } })

  await expect(askAssistant({ question: 'Công ty mình có 12 xe thì nên chọn gói nào?' }, PUBLIC)).resolves.toMatchObject({ kind: 'text', replyId: 'r_2' })
})

test('signed in: the rating goes to the signed-in endpoint with the token, a reason only when there is one', async () => {
  const { calls } = stubBackend({ 'POST /api/assistant/feedback': { body: envelope(null) } })
  const target = { surface: 'app', conversationId: 'c_1', replyId: 'r_1', guestKey: null } as const

  await sendFeedback(target, { rating: 'UP', reason: null })
  await sendFeedback(target, { rating: 'DOWN', reason: 'WRONG' })

  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toStrictEqual([
    { method: 'POST', path: '/api/assistant/feedback', body: { conversationId: 'c_1', replyId: 'r_1', rating: 'UP' } },
    { method: 'POST', path: '/api/assistant/feedback', body: { conversationId: 'c_1', replyId: 'r_1', rating: 'DOWN', reason: 'WRONG' } },
  ])
})

test('a guest: the public endpoint with the guest key, and never a token, even when someone is signed in', async () => {
  const sent: { path: string; headers: Record<string, string> }[] = []
  const { calls } = stubBackend({ 'POST /api/assistant/public/feedback': { body: envelope(null) } })
  const respond = globalThis.fetch
  vi.stubGlobal('fetch', (...args: Parameters<typeof fetch>) => {
    sent.push({ path: new URL(String(args[0])).pathname, headers: { ...(args[1]?.headers as Record<string, string>) } })
    return respond(...args)
  })

  await sendFeedback({ surface: 'public', conversationId: 'c_1', replyId: 'r_1', guestKey: GUEST_KEY }, { rating: 'DOWN', reason: 'UNCLEAR' })

  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toStrictEqual([
    { method: 'POST', path: '/api/assistant/public/feedback', body: { conversationId: 'c_1', replyId: 'r_1', rating: 'DOWN', reason: 'UNCLEAR', guestKey: GUEST_KEY } },
  ])
  expect(sent).toHaveLength(1)
  expect(Object.keys(sent[0]?.headers ?? {}).map((name) => name.toLowerCase())).not.toContain('authorization')
})

test('a guest without a guest key is a coding mistake: it throws and sends nothing', async () => {
  const { calls } = stubBackend({ 'POST /api/assistant/public/feedback': { body: envelope(null) } })

  await expect(sendFeedback({ surface: 'public', conversationId: 'c_1', replyId: 'r_1', guestKey: null }, { rating: 'UP', reason: null })).rejects.toThrow()
  expect(calls).toHaveLength(0)
})

test('the ids are not escaped into a path: they only travel in the body', async () => {
  const { calls } = stubBackend({ 'POST /api/assistant/feedback': { body: envelope(null) } })

  await sendFeedback({ surface: 'app', conversationId: 'c/9', replyId: 'r 1', guestKey: null }, { rating: 'UP', reason: null })

  expect(calls.map(({ path, body }) => ({ path, body }))).toStrictEqual([{ path: '/api/assistant/feedback', body: { conversationId: 'c/9', replyId: 'r 1', rating: 'UP' } }])
})

test('the error of the server is thrown as it is, so the caller can tell "learning unavailable" from the rest', async () => {
  stubBackend({ 'POST /api/assistant/feedback': { status: 503, body: { success: false, code: 'ASSISTANT_LEARNING_UNAVAILABLE', message: 'thô' } } })

  const error = await sendFeedback({ surface: 'app', conversationId: 'c_1', replyId: 'r_1', guestKey: null }, { rating: 'UP', reason: null }).catch((thrown: unknown) => thrown)

  expect(error).toMatchObject({ status: 503, code: 'ASSISTANT_LEARNING_UNAVAILABLE' })
  expect(isLearningUnavailable(error)).toBe(true)
})

test.each([
  ['503 with another code', 503, 'SERVICE_UNAVAILABLE'],
  ['503 without a code', 503, undefined],
  ['500 with the code of learning', 500, 'ASSISTANT_LEARNING_UNAVAILABLE'],
  ['404', 404, 'RESOURCE_NOT_FOUND'],
])('%s is not "learning unavailable"', async (_name, status, code) => {
  stubBackend({ 'POST /api/assistant/feedback': { status, body: { success: false, ...(code === undefined ? {} : { code }), message: 'thô' } } })

  const error = await sendFeedback({ surface: 'app', conversationId: 'c_1', replyId: 'r_1', guestKey: null }, { rating: 'UP', reason: null }).catch((thrown: unknown) => thrown)

  expect(isLearningUnavailable(error)).toBe(false)
})

test('something that is not an API error is not "learning unavailable" either', () => {
  expect(isLearningUnavailable(new Error('x'))).toBe(false)
  expect(isLearningUnavailable(undefined)).toBe(false)
})
