import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { loadConversation, OUTCOME_RETRY_MS, reportOutcome } from './assistant-api'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['assistant']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'assistant',
}))

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/**
 * Báo kết cục của thẻ (`reportOutcome`): gửi rồi quên ở phía màn — màn không chờ và không bao giờ hiện lỗi của nó —, nhưng trả `Promise<boolean>`
 * (`true` là máy chủ nhận) vì bước sau của chuỗi chờ nó. Không bao giờ ném. Mất mạng thì thử lại **một** lần; lỗi của máy chủ (404 hội thoại / thẻ lạ,
 * 5xx) thì không thử lại.
 */
describe('reportOutcome', () => {
  const OUTCOME = { status: 'PARTIAL', okCount: 2, failures: [{ itemIndex: 1, code: 'INVALID_DELIVERY_REQUIREMENT_TRANSITION' }] } as const
  const OUTCOME_PATH = '/api/assistant/conversations/c-9/cards/k_1/outcome'

  test('posts the outcome as it is to the card of the conversation, and says the server took it', async () => {
    const { calls } = stubBackend({ [`POST ${OUTCOME_PATH}`]: { body: envelope(null) } })

    await expect(reportOutcome('c-9', 'k_1', OUTCOME)).resolves.toBe(true)

    expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toStrictEqual([{ method: 'POST', path: OUTCOME_PATH, body: OUTCOME }])
  })

  test('the ids are escaped for the path', async () => {
    const { calls } = stubBackend({ 'POST /api/assistant/conversations/c%2F9/cards/k%201/outcome': { body: envelope(null) } })

    await expect(reportOutcome('c/9', 'k 1', OUTCOME)).resolves.toBe(true)
    expect(calls).toHaveLength(1)
  })

  test.each([
    ['an unknown conversation or card (404)', 404],
    ['a server error (500)', 500],
    ['a refused body (400)', 400],
  ])('%s is "not accepted": false, one try only, nothing thrown', async (_name, status) => {
    const { calls } = stubBackend({ [`POST ${OUTCOME_PATH}`]: { status, body: { success: false, message: 'thô' } } })

    await expect(reportOutcome('c-9', 'k_1', OUTCOME)).resolves.toBe(false)
    expect(calls).toHaveLength(1)
  })

  test('with the network down it waits a moment, tries once more, and says true when that one gets through', async () => {
    vi.useFakeTimers()
    let attempts = 0
    vi.stubGlobal('fetch', () => {
      attempts += 1
      return attempts === 1 ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(new Response(JSON.stringify(envelope(null)), { status: 200 }))
    })

    const result = reportOutcome('c-9', 'k_1', OUTCOME)
    await vi.advanceTimersByTimeAsync(0)
    expect(attempts).toBe(1)
    await vi.advanceTimersByTimeAsync(OUTCOME_RETRY_MS)

    await expect(result).resolves.toBe(true)
    expect(attempts).toBe(2)
  })

  test('with the network down both times it gives up after two tries: false, nothing thrown, no third try', async () => {
    vi.useFakeTimers()
    let attempts = 0
    vi.stubGlobal('fetch', () => {
      attempts += 1
      return Promise.reject(new TypeError('Failed to fetch'))
    })

    const result = reportOutcome('c-9', 'k_1', OUTCOME)
    await vi.advanceTimersByTimeAsync(OUTCOME_RETRY_MS * 5)

    await expect(result).resolves.toBe(false)
    expect(attempts).toBe(2)
  })

  test('a failure of the server on the second try is final too', async () => {
    vi.useFakeTimers()
    let attempts = 0
    vi.stubGlobal('fetch', () => {
      attempts += 1
      return attempts === 1 ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve(new Response('{}', { status: 500 }))
    })

    const result = reportOutcome('c-9', 'k_1', OUTCOME)
    await vi.advanceTimersByTimeAsync(OUTCOME_RETRY_MS * 5)

    await expect(result).resolves.toBe(false)
    expect(attempts).toBe(2)
  })
})

/**
 * Nạp lại chữ của cuộc trò chuyện sau khi tải trang (`loadConversation`, `GET /api/assistant/conversations/{mã}`): chỉ chữ của người hỏi và của Lumo, theo thứ
 * tự máy chủ gửi. Hội thoại máy chủ không còn nhận (404) là "đã mất" — màn bắt đầu cuộc mới, không báo lỗi; lỗi khác (mất mạng, 5xx) là "chưa nạp được", cuộc
 * trò chuyện vẫn nói tiếp được.
 */
describe('loadConversation', () => {
  const HISTORY = {
    conversationId: 'c-9',
    messages: [
      { role: 'user', content: 'Chuyến nào đang chạy?', createdAt: '2026-11-30T03:00:00Z' },
      { role: 'assistant', content: 'Có 2 chuyến đang chạy.', createdAt: '2026-11-30T03:00:04Z' },
    ],
  }

  test('reads the text of the conversation in the order the server sent it', async () => {
    const { calls } = stubBackend({ 'GET /api/assistant/conversations/c-9': { body: envelope(HISTORY) } })

    await expect(loadConversation('c-9')).resolves.toStrictEqual({
      kind: 'messages',
      messages: [{ role: 'user', text: 'Chuyến nào đang chạy?' }, { role: 'assistant', text: 'Có 2 chuyến đang chạy.' }],
    })
    expect(calls.map(({ method, path }) => ({ method, path }))).toStrictEqual([{ method: 'GET', path: '/api/assistant/conversations/c-9' }])
  })

  test('keeps only the lines that are text of the user or of Lumo: another role, an empty line and a line that is not text are dropped', async () => {
    const messages = [
      { role: 'user', content: 'Chào' },
      { role: 'system', content: 'Bạn là trợ lý' },
      { role: 'assistant', content: '   ' },
      { role: 'assistant', content: null },
      { role: 'user', content: 42 },
      { role: 'assistant', content: 'Chào bạn.' },
    ]
    stubBackend({ 'GET /api/assistant/conversations/c-9': { body: envelope({ conversationId: 'c-9', messages }) } })

    await expect(loadConversation('c-9')).resolves.toStrictEqual({ kind: 'messages', messages: [{ role: 'user', text: 'Chào' }, { role: 'assistant', text: 'Chào bạn.' }] })
  })

  test.each([['null', null], ['missing', undefined]])('a conversation whose messages are %s has no line', async (_name, messages) => {
    stubBackend({ 'GET /api/assistant/conversations/c-9': { body: envelope({ conversationId: 'c-9', messages }) } })

    await expect(loadConversation('c-9')).resolves.toStrictEqual({ kind: 'messages', messages: [] })
  })

  test.each([
    ['a 404 without a code', { success: false, message: 'Not found' }],
    ['RESOURCE_NOT_FOUND', { success: false, code: 'RESOURCE_NOT_FOUND', message: 'Not found' }],
  ])('%s is a conversation the server no longer knows: gone, not an error', async (_name, body) => {
    stubBackend({ 'GET /api/assistant/conversations/c-9': { status: 404, body } })

    await expect(loadConversation('c-9')).resolves.toStrictEqual({ kind: 'gone' })
  })

  test('the id is escaped for the path', async () => {
    const { calls } = stubBackend({ 'GET /api/assistant/conversations/c%2F9': { body: envelope(HISTORY) } })

    await loadConversation('c/9')
    expect(calls).toHaveLength(1)
  })

  test.each([['a server error', 500], ['a refusal of the account', 403]])('%s is "not loaded", never thrown', async (_name, status) => {
    stubBackend({ 'GET /api/assistant/conversations/c-9': { status, body: { success: false, message: 'thô' } } })

    await expect(loadConversation('c-9')).resolves.toStrictEqual({ kind: 'failed' })
  })

  test('no network is "not loaded", never thrown', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))

    await expect(loadConversation('c-9')).resolves.toStrictEqual({ kind: 'failed' })
  })
})
