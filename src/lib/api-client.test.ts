import { expect, test, vi } from 'vitest'
import { ApiError, connectApiAuth, createApiClient } from './api-client'

type Call = { url: string; init: RequestInit }

function respond(status: number, body: unknown): Response {
  return { ok: status >= 200 && status < 300, status, text: () => Promise.resolve(body === undefined ? '' : JSON.stringify(body)) } as Response
}

function clientWith(response: Response | (() => Promise<Response>), token: string | null = 'TOKEN') {
  const calls: Call[] = []
  const fetchImpl = vi.fn((url: string, init: RequestInit) => {
    calls.push({ url, init })
    return typeof response === 'function' ? response() : Promise.resolve(response)
  })
  const client = createApiClient({ baseUrl: 'http://api.test', accessToken: () => Promise.resolve(token), fetch: fetchImpl as unknown as typeof fetch, timeoutMs: 20 })
  return { client, calls }
}

async function failure(run: () => Promise<unknown>): Promise<ApiError> {
  try {
    await run()
  } catch (error) {
    if (error instanceof ApiError) return error
    throw error
  }
  throw new Error('lượt gọi không ném lỗi')
}

/** Máy chủ giả trả 401 cho mọi token trừ `accepted`; phiên giả làm mới ra `fresh`. */
function clientWithSession(accepted: string | null, fresh: string | null | Error) {
  const sent: (string | null)[] = []
  const fetchImpl = vi.fn((_url: string, init: RequestInit) => {
    const token = (init.headers as Record<string, string>).Authorization ?? null
    sent.push(token)
    return Promise.resolve(token === `Bearer ${accepted}` ? respond(200, { success: true, data: 'ok' }) : respond(401, undefined))
  })
  const refreshToken = vi.fn(() => (fresh instanceof Error ? Promise.reject(fresh) : Promise.resolve(fresh)))
  const onUnauthorized = vi.fn()
  const client = createApiClient({
    baseUrl: 'http://api.test',
    accessToken: () => Promise.resolve('OLD'),
    refreshToken,
    onUnauthorized,
    fetch: fetchImpl as unknown as typeof fetch,
    timeoutMs: 20,
  })
  return { client, sent, refreshToken, onUnauthorized }
}

test('a 401 refreshes the token once and sends the same call again; the session stays', async () => {
  const { client, sent, onUnauthorized } = clientWithSession('NEW', 'NEW')
  expect(await client.post('/api/x', { body: { a: 1 } })).toBe('ok')
  expect(sent).toStrictEqual(['Bearer OLD', 'Bearer NEW'])
  expect(onUnauthorized).not.toHaveBeenCalled()
})

test('still 401 with the refreshed token: the session is rejected and the call fails UNAUTHENTICATED', async () => {
  const { client, sent, refreshToken, onUnauthorized } = clientWithSession(null, 'NEW')
  expect((await failure(() => client.get('/api/x'))).code).toBe('UNAUTHENTICATED')
  expect(sent).toStrictEqual(['Bearer OLD', 'Bearer NEW'])
  expect([refreshToken.mock.calls.length, onUnauthorized.mock.calls.length]).toStrictEqual([1, 1])
})

test('a refresh that fails on the network, or a session already closed, does not retry or end the session here', async () => {
  for (const fresh of [new TypeError('Failed to fetch'), null]) {
    const { client, sent, onUnauthorized } = clientWithSession('NEW', fresh)
    expect((await failure(() => client.get('/api/x'))).status).toBe(401)
    expect(sent).toStrictEqual(['Bearer OLD'])
    expect(onUnauthorized).not.toHaveBeenCalled()
  }
})

test('opens the backend envelope and returns its data, sending the session token', async () => {
  const { client, calls } = clientWith(respond(200, { success: true, data: { id: 7 } }))
  await expect(client.get('/api/users/me', { query: { page: 0, q: 'biên hoà', skip: undefined } })).resolves.toStrictEqual({ id: 7 })
  expect(calls[0]?.url).toBe('http://api.test/api/users/me?page=0&q=bi%C3%AAn+ho%C3%A0')
  expect(calls[0]?.init.headers).toMatchObject({ Authorization: 'Bearer TOKEN', Accept: 'application/json' })
})

test('getRaw keeps the whole PageResponse; get returns only its data', async () => {
  const page = { success: true, data: [{ id: 7 }], page: 1, size: 20, totalElements: 21, totalPages: 2, last: true }
  await expect(clientWith(respond(200, page)).client.getRaw('/api/users')).resolves.toStrictEqual(page)
  await expect(clientWith(respond(200, page)).client.get('/api/users')).resolves.toStrictEqual([{ id: 7 }])
})

test('sends a JSON body; without a session there is no Authorization header', async () => {
  const { client, calls } = clientWith(respond(200, { success: true, data: null }), null)
  await client.post('/api/users', { body: { email: 'a@b.vn' } })
  expect(calls[0]?.init).toMatchObject({ method: 'POST', body: '{"email":"a@b.vn"}' })
  expect(calls[0]?.init.headers).toMatchObject({ 'Content-Type': 'application/json' })
  expect(calls[0]?.init.headers).not.toHaveProperty('Authorization')
})

test('a business error keeps the backend code, the HTTP status and the parameters', async () => {
  const { client } = clientWith(respond(409, { success: false, code: 'USER_ALREADY_EXISTS', message: 'không hiện ra màn', errors: { email: 'a@b.vn' } }))
  expect(await failure(() => client.post('/api/users'))).toMatchObject({ code: 'USER_ALREADY_EXISTS', status: 409, params: { email: 'a@b.vn' } })
})

test('a 403 that locks the whole account asks the session to re-read the profile; any other 403 does not', async () => {
  const onAccountLocked = vi.fn()
  connectApiAuth(() => Promise.resolve('TOKEN'), { refreshToken: () => Promise.resolve(null), onUnauthorized: vi.fn(), onAccountLocked })
  try {
    for (const code of ['SUBSCRIPTION_EXPIRED', 'ACCOUNT_FLAGGED']) {
      const { client } = clientWith(respond(403, { success: false, code }))
      expect(await failure(() => client.get('/api/trips'))).toMatchObject({ code, status: 403 })
    }
    const { client } = clientWith(respond(403, { success: false, code: 'FORBIDDEN_COMPANY' }))
    await failure(() => client.get('/api/trips/7'))
    expect(onAccountLocked).toHaveBeenCalledTimes(2)
  } finally {
    connectApiAuth(() => Promise.resolve(null))
  }
})

test('statuses without a code map to transport codes', async () => {
  expect((await failure(() => clientWith(respond(401, undefined)).client.get('/x'))).code).toBe('UNAUTHENTICATED')
  expect((await failure(() => clientWith(respond(403, undefined)).client.get('/x'))).code).toBe('UNAUTHORIZED')
  const broken = { ok: false, status: 500, text: () => Promise.resolve('<html>') } as Response
  expect((await failure(() => clientWith(broken).client.get('/x'))).code).toBe('SERVER_ERROR')
  const codes = await Promise.all([400, 402, 404, 409, 422].map(async (status) => (await failure(() => clientWith(respond(status, { success: false, message: 'thô' })).client.get('/x'))).code))
  expect(codes).toStrictEqual(['BAD_REQUEST', 'PAYMENT_REQUIRED', 'NOT_FOUND', 'CONFLICT', 'BAD_REQUEST'])
})

test('no response at all is NETWORK_ERROR; a request that outlives the limit is TIMEOUT', async () => {
  const offline = clientWith(() => Promise.reject(new TypeError('Failed to fetch')))
  expect(await failure(() => offline.client.get('/x'))).toMatchObject({ code: 'NETWORK_ERROR', status: 0 })

  const slow = createApiClient({
    baseUrl: 'http://api.test',
    accessToken: () => Promise.resolve(null),
    timeoutMs: 10,
    fetch: ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted')))
      })) as unknown as typeof fetch,
  })
  expect((await failure(() => slow.get('/x'))).code).toBe('TIMEOUT')
})

test('one call can wait longer than the client limit (the assistant waits for the model)', async () => {
  const answerAfter = (ms: number) =>
    ((_url: string, init: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        const timer = setTimeout(() => resolve(respond(200, { success: true, data: 'đã trả lời' })), ms)
        init.signal?.addEventListener('abort', () => {
          clearTimeout(timer)
          reject(new Error('aborted'))
        })
      })) as unknown as typeof fetch
  const client = createApiClient({ baseUrl: 'http://api.test', accessToken: () => Promise.resolve(null), timeoutMs: 10, fetch: answerAfter(40) })

  expect((await failure(() => client.post('/x', { body: {} }))).code).toBe('TIMEOUT')
  await expect(client.post('/x', { body: {}, timeoutMs: 200 })).resolves.toBe('đã trả lời')
})

test('a call cancelled by its caller rethrows the abort reason, not a network error or a timeout', async () => {
  const hang = ((_url: string, init: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new Error('aborted')))
    })) as unknown as typeof fetch
  const client = createApiClient({ baseUrl: 'http://api.test', accessToken: () => Promise.resolve(null), timeoutMs: 1_000, fetch: hang })
  const controller = new AbortController()
  const call = client.post('/x', { body: {}, signal: controller.signal })
  const reason = new DOMException('đổi khoá', 'AbortError')
  controller.abort(reason)
  await expect(call).rejects.toBe(reason)

  // Đã huỷ trước khi gửi: không gửi gì
  const sent = vi.fn(hang)
  const idle = createApiClient({ baseUrl: 'http://api.test', accessToken: () => Promise.resolve(null), fetch: sent as unknown as typeof fetch })
  await expect(idle.get('/x', { signal: controller.signal })).rejects.toBe(reason)
  expect(sent).not.toHaveBeenCalled()
})

test('getRaw returns the whole body, keeping the page numbers of a paged list', async () => {
  const page = { success: true, data: [{ id: 1 }], page: 0, totalPages: 3, last: false }
  const { client } = clientWith(respond(200, page))
  await expect(client.getRaw('/api/packages', { query: { page: 0 } })).resolves.toStrictEqual(page)
})

test('postForm sends multipart without a JSON content type, so the browser adds the boundary', async () => {
  const { client, calls } = clientWith(respond(200, { success: true, data: { rows: 2 } }))
  const form = new FormData()
  form.append('file', new Blob(['a,b']), 'kien.csv')
  await expect(client.postForm('/api/packages/import/preview', form)).resolves.toStrictEqual({ rows: 2 })
  expect(calls[0]?.init.body).toBe(form)
  expect(calls[0]?.init.headers).not.toHaveProperty('Content-Type')
  expect(calls[0]?.init.headers).toMatchObject({ Authorization: 'Bearer TOKEN' })
})

test('download returns the file as a Blob; a failed download still reads the code of the envelope', async () => {
  const png = new Blob(['png-bytes'], { type: 'image/png' })
  const ok = clientWith({ ok: true, status: 200, blob: () => Promise.resolve(png) } as Response)
  await expect(ok.client.download('/api/packages/7/qr')).resolves.toBe(png)
  expect(ok.calls[0]?.init).toMatchObject({ method: 'GET', headers: { Accept: '*/*' } })

  const posted = clientWith({ ok: true, status: 200, blob: () => Promise.resolve(png) } as Response)
  await posted.client.download('/api/packages/export/labels', { method: 'POST', body: { packageIds: [1, 2] } })
  expect(posted.calls[0]?.init).toMatchObject({ method: 'POST', body: '{"packageIds":[1,2]}' })

  const failed = clientWith(respond(400, { success: false, code: 'EXPORT_TOO_MANY_PACKAGES' }))
  const error = await failure(() => failed.client.download('/api/packages/export/labels', { method: 'POST', body: {} }))
  expect([error.code, error.status]).toStrictEqual(['EXPORT_TOO_MANY_PACKAGES', 400])
})
