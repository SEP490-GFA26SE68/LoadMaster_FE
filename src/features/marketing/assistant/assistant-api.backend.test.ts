import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend, type FakeCall } from '@/test/fake-backend'
import { askAssistant, type AssistantAskContext } from './assistant-api'
import { ASSISTANT_SUPPORTS } from './assistant-dto'
import { openableLinks } from './assistant-links'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['assistant']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'assistant',
}))

/**
 * Trợ lý khi nhóm `assistant` nối máy chủ: câu gõ cần mô hình đi tới mô hình (`POST /api/assistant/public/messages` ở trang công
 * khai, `POST /api/assistant/messages` trong ứng dụng); câu cơ bản ở trang công khai và câu gợi ý (có chủ đề) là câu soạn sẵn, câu xã
 * giao là câu của từ điển — mỗi lượt đó gửi một lượt đếm không có chữ khách gõ. Mô hình không trả lời được (`ASSISTANT_*`, 5xx, mất mạng)
 * thì câu soạn sẵn chỉ hiện khi đúng chủ đề khách hỏi, không thì Lumo nói thật là chưa trả lời được; lỗi khác báo lỗi như mọi màn.
 */
const GUEST_KEY = 'k'.repeat(32)
const PUBLIC: AssistantAskContext = { surface: 'public', locale: 'vi', conversationId: null, guestKey: GUEST_KEY }
const APP: AssistantAskContext = { surface: 'app', locale: 'en', conversationId: null, guestKey: null, page: { path: '/chuyen', title: 'Chuyến hàng' } }

const reply = (conversationId: string, extra: Record<string, unknown> = {}) =>
  envelope({ conversationId, reply: 'Gói Pro giá 3.500.000 đ mỗi tháng.', uiActions: [], links: [], handoff: { offered: false, ticketCode: null }, usage: null, ...extra })

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('a typed question on a public page goes to the public endpoint with the guest key, and the reply is the model text', async () => {
  const { calls } = stubBackend({ 'POST /api/assistant/public/messages': { body: reply('c-1', { links: [{ label: 'Bảng giá', to: '/bang-gia' }] }) } })

  const answer = await askAssistant({ question: 'Gói Pro hơn gói Basic ở điểm nào?' }, PUBLIC)

  expect(answer).toStrictEqual({
    kind: 'text', conversationId: 'c-1', replyId: null, text: 'Gói Pro giá 3.500.000 đ mỗi tháng.', uiActions: [],
    links: [{ label: 'Bảng giá', to: '/bang-gia' }], navigate: null, handoff: { offered: false, ticketCode: null }, proposal: null,
  })
  expect(calls.map((call) => call.body)).toStrictEqual([{ message: 'Gói Pro hơn gói Basic ở điểm nào?', locale: 'vi', guestKey: GUEST_KEY, supports: ['open_page', 'proposal', 'proposal_v2'] }])
})

test('in the app the question goes to the signed-in endpoint with the open screen, and a known conversation is continued', async () => {
  const { calls } = stubBackend({ 'POST /api/assistant/messages': { body: reply('c-9', { handoff: { offered: true, ticketCode: null } }) } })

  const answer = await askAssistant({ question: 'How do I re-optimize?' }, { ...APP, conversationId: 'c-9' })

  expect(answer).toMatchObject({ kind: 'text', conversationId: 'c-9', handoff: { offered: true, ticketCode: null } })
  expect(calls.map((call) => call.body)).toStrictEqual([
    { conversationId: 'c-9', message: 'How do I re-optimize?', locale: 'en', page: { path: '/chuyen', title: 'Chuyến hàng' }, supports: ['open_page', 'proposal', 'proposal_v2'] },
  ])
})

test('from the server Planner the question carries the open plan, and the reply keeps its interface commands without empty fields', async () => {
  const uiActions = [
    { type: 'selectPackage', packageCode: 'PK-7', preset: null, step: null, mode: null, tab: null },
    { type: 'setCameraPreset', packageCode: null, preset: 'tren', step: null, mode: null, tab: null },
  ]
  const { calls } = stubBackend({ 'POST /api/assistant/messages': { body: reply('c-3', { uiActions }) } })
  const viewer = { tripCode: 'TRIP-0007', loadPlanId: 41, selectedPackageCode: null }

  const answer = await askAssistant({ question: 'Kiện PK-7 nằm đâu?' }, { ...APP, viewer })

  expect(answer.kind === 'text' ? answer.uiActions : null).toStrictEqual([{ type: 'selectPackage', packageCode: 'PK-7' }, { type: 'setCameraPreset', preset: 'tren' }])
  expect(calls.map((call) => call.body)).toStrictEqual([
    { message: 'Kiện PK-7 nằm đâu?', locale: 'en', page: { path: '/chuyen', title: 'Chuyến hàng' }, viewer, supports: ['open_page', 'proposal', 'proposal_v2'] },
  ])
})

test('a conversation the server no longer knows (another account, expired) is started over once, not reported as an error', async () => {
  const { calls } = stubBackend({
    'POST /api/assistant/messages': (call: FakeCall) =>
      call.body !== null && typeof call.body === 'object' && 'conversationId' in call.body
        ? { status: 404, body: { success: false, code: 'RESOURCE_NOT_FOUND', message: 'Not found' } }
        : { body: reply('c-new') },
  })

  await expect(askAssistant({ question: 'Chuyến nào đang chạy?' }, { ...APP, conversationId: 'c-old' })).resolves.toMatchObject({ conversationId: 'c-new' })
  expect(calls).toHaveLength(2)
})

test('a suggested question (with its topic) is answered from the prepared answers without calling the server', async () => {
  const { calls } = stubBackend({})
  await expect(askAssistant({ question: 'Giá các gói?', topicId: 'plans' }, PUBLIC)).resolves.toStrictEqual({
    kind: 'topic', topicId: 'plans', escalatable: true,
  })
  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toStrictEqual([
    { method: 'POST', path: '/api/assistant/public/route-events', body: { route: 'PREPARED', topicId: 'plans', locale: 'vi' } },
  ])
})

test('a basic typed question on a public page is answered from the prepared answers; a deep one goes to the model', async () => {
  const { calls } = stubBackend({ 'POST /api/assistant/public/messages': { body: reply('c-5') } })

  await expect(askAssistant({ question: 'Gói Pro giá bao nhiêu?' }, PUBLIC)).resolves.toStrictEqual({
    kind: 'topic', topicId: 'plans', escalatable: true,
  })
  expect(calls.map((call) => call.path)).toStrictEqual(['/api/assistant/public/route-events'])

  await expect(askAssistant({ question: 'Công ty mình có 12 xe thì nên chọn gói nào?' }, PUBLIC)).resolves.toMatchObject({ kind: 'text' })
  expect(calls.map((call) => call.path)).toStrictEqual(['/api/assistant/public/route-events', '/api/assistant/public/messages'])
})

test('inside a model conversation a basic question keeps going to the model; small talk never does', async () => {
  const { calls } = stubBackend({ 'POST /api/assistant/public/messages': { body: reply('c-7') } })
  const continued = { ...PUBLIC, conversationId: 'c-7' }

  await expect(askAssistant({ question: 'Gói Pro giá bao nhiêu?' }, continued)).resolves.toMatchObject({ kind: 'text', conversationId: 'c-7' })
  await expect(askAssistant({ question: 'cảm ơn bạn nhé' }, continued)).resolves.toStrictEqual({ kind: 'smallTalk', smallTalk: 'THANKS' })
  expect(calls.map(({ path, body }) => ({ path, body }))).toStrictEqual([
    { path: '/api/assistant/public/messages', body: { conversationId: 'c-7', message: 'Gói Pro giá bao nhiêu?', locale: 'vi', guestKey: GUEST_KEY, supports: ['open_page', 'proposal', 'proposal_v2'] } },
    { path: '/api/assistant/public/route-events', body: { route: 'SMALL_TALK', topicId: null, locale: 'vi' } },
  ])
})

test('"ask Lumo for details" sends the very same question to the model and counts one escalation', async () => {
  const { calls } = stubBackend({ 'POST /api/assistant/public/messages': { body: reply('c-8') } })

  await expect(askAssistant({ question: 'Gói Pro giá bao nhiêu?', topicId: 'plans', escalate: true }, PUBLIC)).resolves.toMatchObject({ kind: 'text' })
  expect(calls.map(({ path, body }) => ({ path, body }))).toStrictEqual([
    { path: '/api/assistant/public/route-events', body: { route: 'ESCALATED', topicId: 'plans', locale: 'vi' } },
    { path: '/api/assistant/public/messages', body: { message: 'Gói Pro giá bao nhiêu?', locale: 'vi', guestKey: GUEST_KEY, supports: ['open_page', 'proposal', 'proposal_v2'] } },
  ])
})

test('a route event carries no token, no guest key and nothing the visitor typed, and its failure is ignored', async () => {
  const sent: { url: string; init: RequestInit }[] = []
  vi.stubGlobal('fetch', (url: string, init: RequestInit = {}) => {
    sent.push({ url, init })
    return Promise.reject(new TypeError('Failed to fetch'))
  })

  await expect(askAssistant({ question: 'Gói Pro giá bao nhiêu? Mình tên Lan, số 0909 123 456' , topicId: 'plans' }, PUBLIC)).resolves.toMatchObject({ kind: 'topic' })

  expect(sent).toHaveLength(1)
  const headers = new Headers(sent[0]?.init.headers)
  expect(headers.has('Authorization')).toBe(false)
  expect(JSON.parse(String(sent[0]?.init.body))).toStrictEqual({ route: 'PREPARED', topicId: 'plans', locale: 'vi' })
  expect(String(sent[0]?.init.body)).not.toContain(GUEST_KEY)
})

test('in the app only small talk skips the model', async () => {
  const { calls } = stubBackend({ 'POST /api/assistant/messages': { body: reply('c-4') } })

  await expect(askAssistant({ question: 'How much is the Pro plan?' }, APP)).resolves.toMatchObject({ kind: 'text' })
  await expect(askAssistant({ question: 'thanks!' }, APP)).resolves.toStrictEqual({ kind: 'smallTalk', smallTalk: 'THANKS' })
  expect(calls.map((call) => call.path)).toStrictEqual(['/api/assistant/messages'])
})

/** Máy chủ trả lỗi cho lượt hỏi của một bề mặt. */
const failing = (status: number, code: string | null) =>
  stubBackend(
    Object.fromEntries(
      ['public/messages', 'messages'].map((path) => [`POST /api/assistant/${path}`, { status, body: code === null ? null : { success: false, code, message: 'thô' } }]),
    ),
  )

test('the model is down and no prepared answer fits the question: say so, on both surfaces — never an answer about something else', async () => {
  for (const context of [PUBLIC, { ...APP, locale: 'vi' as const }]) {
    for (const question of ['Chở cá koi từ Sài Gòn ra Đà Lạt cần chuẩn bị gì?', 'Chuyển trọ thì thuê xe tải cỡ nào?', 'Giá các gói đã gồm VAT chưa?', 'Viết thơ giúp tôi']) {
      failing(503, 'ASSISTANT_BUDGET_EXCEEDED')
      await expect(askAssistant({ question }, context)).resolves.toStrictEqual({ kind: 'unavailable', reason: 'DOWN' })
      failing(502, null)
      await expect(askAssistant({ question }, context)).resolves.toStrictEqual({ kind: 'unavailable', reason: 'DOWN' })
      failing(429, 'ASSISTANT_RATE_LIMITED')
      await expect(askAssistant({ question }, context)).resolves.toStrictEqual({ kind: 'unavailable', reason: 'LIMIT' })
    }
  }
})

test('the model is down and the question is squarely one prepared topic: that topic, even in the middle of a conversation', async () => {
  const basic = { question: 'Gói Pro giá bao nhiêu?' }
  for (const context of [APP, { ...APP, locale: 'vi' as const }, { ...PUBLIC, conversationId: 'c-7' }]) {
    failing(503, 'ASSISTANT_UNAVAILABLE')
    await expect(askAssistant(basic, context)).resolves.toStrictEqual({ kind: 'topic', topicId: 'plans', escalatable: false })
  }
  failing(503, 'ASSISTANT_UNAVAILABLE')
  await expect(askAssistant({ question: 'Cho mình hỏi kỹ hơn', topicId: 'plans', escalate: true }, PUBLIC)).resolves.toStrictEqual({
    kind: 'topic', topicId: 'plans', escalatable: false,
  })
})

test('a refusal that is not about availability is still an error', async () => {
  failing(400, 'INVALID_INPUT')
  await expect(askAssistant({ question: 'Giá các gói đã gồm VAT chưa?' }, PUBLIC)).rejects.toMatchObject({ code: 'INVALID_INPUT' })
})

test('"Try again" sends the very same question straight to the model and counts nothing', async () => {
  const { calls } = stubBackend({ 'POST /api/assistant/public/messages': { body: reply('c-5') } })

  await expect(askAssistant({ question: 'Gói Pro giá bao nhiêu?', retry: true }, PUBLIC)).resolves.toMatchObject({ kind: 'text', conversationId: 'c-5' })
  expect(calls.map(({ path, body }) => ({ path, body }))).toStrictEqual([
    { path: '/api/assistant/public/messages', body: { message: 'Gói Pro giá bao nhiêu?', locale: 'vi', guestKey: GUEST_KEY, supports: ['open_page', 'proposal', 'proposal_v2'] } },
  ])
})

test('a reply without links, actions, navigate or handoff reads as empty lists, no screen to open and no offer', async () => {
  stubBackend({ 'POST /api/assistant/public/messages': { body: envelope({ conversationId: 'c-2', reply: 'Chào bạn.', uiActions: null, links: null, navigate: null, handoff: null }) } })
  await expect(askAssistant({ question: 'Lumo trả lời được những gì?' }, PUBLIC)).resolves.toStrictEqual({
    kind: 'text', conversationId: 'c-2', replyId: null, text: 'Chào bạn.', uiActions: [], links: [], navigate: null, handoff: { offered: false, ticketCode: null }, proposal: null,
  })
})

test('a screen the user asked to open comes back as navigate; an older server without the field reads as none', async () => {
  const to = { label: 'Đội xe', to: '/doi-xe' }
  stubBackend({ 'POST /api/assistant/messages': { body: reply('c-5', { links: [to], navigate: to }) } })
  await expect(askAssistant({ question: 'Mở trang đội xe giúp tôi' }, APP)).resolves.toMatchObject({ links: [to], navigate: to })

  stubBackend({ 'POST /api/assistant/messages': { body: envelope({ conversationId: 'c-6', reply: 'Chào bạn.', handoff: null }) } })
  await expect(askAssistant({ question: 'Lumo trả lời được những gì?' }, APP)).resolves.toMatchObject({ navigate: null })
})

/**
 * Màn Lumo được bảo mở (`navigate`) luôn nằm trong danh sách liên kết, đứng đầu — kể cả khi máy chủ đã đưa đủ ba liên kết khác: màn tự mở bị
 * chốt chặn (đang Chỉnh sửa, hộp thoại che…) thì liên kết là lối mở duy nhất, không thể không có. Trần ba liên kết do `openableLinks` giữ lúc vẽ.
 */
test('the screen to open is prepended to the links when the server left it out, so a full list still has a way to open it by hand', async () => {
  const fleet = { label: 'Đội xe', to: '/doi-xe' }
  const others = [{ label: 'Chuyến hàng', to: '/chuyen' }, { label: 'Giám sát', to: '/giam-sat' }, { label: 'Hồ sơ', to: '/ho-so' }]
  stubBackend({ 'POST /api/assistant/messages': { body: reply('c-7', { links: others, navigate: fleet }) } })

  const answer = await askAssistant({ question: 'Mở trang đội xe giúp tôi' }, APP)

  expect(answer).toMatchObject({ navigate: fleet, links: [fleet, ...others] })
  expect(openableLinks(answer.kind === 'text' ? answer.links : [], () => true)).toStrictEqual([fleet, others[0], others[1]])
})

test('a screen to open that is already among the links is not repeated, and no links at all still leaves the screen to open as the only link', async () => {
  const fleet = { label: 'Đội xe', to: '/doi-xe' }
  const trips = { label: 'Chuyến hàng', to: '/chuyen' }
  stubBackend({ 'POST /api/assistant/messages': { body: reply('c-8', { links: [trips, fleet], navigate: { label: 'Xe', to: '/doi-xe' } }) } })
  await expect(askAssistant({ question: 'Mở trang đội xe giúp tôi' }, APP)).resolves.toMatchObject({ links: [trips, fleet] })

  stubBackend({ 'POST /api/assistant/messages': { body: reply('c-9', { links: null, navigate: fleet }) } })
  await expect(askAssistant({ question: 'Mở trang đội xe giúp tôi' }, APP)).resolves.toMatchObject({ links: [fleet], navigate: fleet })
})

/**
 * Web mở được màn Lumo bảo mở (`pageToOpen`) và vẽ được thẻ đề xuất; Mobile và bản web cũ thì không. Máy chủ chỉ đưa công cụ `open_page` và
 * công cụ soạn thẻ cho mô hình khi yêu cầu nói vậy — nên cả hai endpoint (trong ứng dụng và khách) gửi `supports: ['open_page', 'proposal', 'proposal_v2']`, một
 * hằng chung `ASSISTANT_SUPPORTS`. Máy chủ cũ bỏ qua trường lạ.
 */
test.each([
  ['the signed-in endpoint', 'POST /api/assistant/messages', APP],
  ['the guest endpoint', 'POST /api/assistant/public/messages', PUBLIC],
] as const)('%s is told this client can open screens and show proposal cards', async (_name, route, context) => {
  const { calls } = stubBackend({ [route]: { body: reply('c-10') } })

  await askAssistant({ question: 'Mở trang đội xe giúp tôi' }, context)

  expect(calls.map((call) => call.body)).toStrictEqual([expect.objectContaining({ supports: ['open_page', 'proposal', 'proposal_v2'] })])
  expect(ASSISTANT_SUPPORTS).toStrictEqual(['open_page', 'proposal', 'proposal_v2'])
})

/**
 * Thẻ đề xuất ("đưa N yêu cầu giao vào chuyến"): máy chủ soạn, không ghi gì. Trong ứng dụng `proposal` thành kiểu của màn (mã số thành chuỗi);
 * ở trang công khai bị bỏ — khách không có chuyến để đưa vào; loại lạ hay danh sách rỗng thì câu trả lời chỉ là chữ.
 */
const PROPOSAL = {
  type: 'ASSIGN_REQUIREMENTS', tripId: 14, tripCode: 'TRIP-2026-1101', backToDraft: true,
  items: [{ requirementId: 31, customerName: 'Công ty An Phát', destination: 'Kho Bình Dương', deadline: '2026-11-28T15:00:00', packages: 2 }],
}

test('in the app a proposal of the server comes back typed, with its ids as strings', async () => {
  stubBackend({ 'POST /api/assistant/messages': { body: reply('c-11', { proposal: PROPOSAL }) } })

  await expect(askAssistant({ question: 'Đưa yêu cầu vào chuyến này' }, APP)).resolves.toMatchObject({
    kind: 'text',
    proposal: {
      type: 'ASSIGN_REQUIREMENTS', tripId: '14', tripCode: 'TRIP-2026-1101', backToDraft: true,
      items: [{ requirementId: '31', customerName: 'Công ty An Phát', destination: 'Kho Bình Dương', deadline: '2026-11-28T15:00:00', packages: 2 }],
    },
  })
})

test('on a public page a proposal is ignored', async () => {
  stubBackend({ 'POST /api/assistant/public/messages': { body: reply('c-12', { proposal: PROPOSAL }) } })

  await expect(askAssistant({ question: 'Công ty mình có 12 xe thì nên chọn gói nào?' }, PUBLIC)).resolves.toMatchObject({ kind: 'text', proposal: null })
})

test.each([
  ['an unknown type', { ...PROPOSAL, type: 'CANCEL_TRIP' }],
  ['no items', { ...PROPOSAL, items: [] }],
  ['a malformed id', { ...PROPOSAL, tripId: 'abc' }],
  ['null', null],
])('%s leaves the answer as plain text', async (_name, proposal) => {
  stubBackend({ 'POST /api/assistant/messages': { body: reply('c-13', { proposal }) } })

  await expect(askAssistant({ question: 'Đưa yêu cầu vào chuyến này' }, APP)).resolves.toMatchObject({ kind: 'text', text: 'Gói Pro giá 3.500.000 đ mỗi tháng.', proposal: null })
})

/**
 * Thẻ một việc (tối ưu tuyến, duyệt tuyến, duyệt phương án, duyệt tài xế): cùng `proposal` của câu trả lời, kèm chi tiết, cảnh báo, mã số của thứ tác động tới. Trong ứng dụng thành kiểu của màn;
 * ở trang công khai bị bỏ; thiếu mã số mà loại đó cần thì chỉ còn chữ. Loại nào có thẻ là do bảng việc của thẻ (`hasCard`): `RUN_OPTIMIZATION` chưa có việc nên chưa thành thẻ.
 */
const CARD = {
  id: 'k_3', type: 'APPROVE_ROUTE', tripId: 14, tripCode: 'TRIP-2026-1101', tripName: 'Tuyến sáng', backToDraft: false,
  details: [{ code: 'OPTION', value: 'B' }, { code: 'DISTANCE_KM', value: '42.5' }], warning: 'STALES_PLANS', target: { routePlanId: 91 }, creditCost: null, creditBalance: null, nextSteps: ['RUN_OPTIMIZATION'],
}

test('in the app a one-job card of the server comes back typed, with its ids as strings', async () => {
  stubBackend({ 'POST /api/assistant/messages': { body: reply('c-14', { proposal: CARD }) } })

  await expect(askAssistant({ question: 'Duyệt tuyến B của chuyến này' }, APP)).resolves.toMatchObject({
    kind: 'text',
    proposal: {
      id: 'k_3', type: 'APPROVE_ROUTE', tripId: '14', tripCode: 'TRIP-2026-1101', tripName: 'Tuyến sáng', warning: 'STALES_PLANS', target: { routePlanId: '91' },
      details: [{ code: 'OPTION', value: 'B' }, { code: 'DISTANCE_KM', value: '42.5' }], nextSteps: ['RUN_OPTIMIZATION'],
    },
  })
})

test.each([
  ['OPTIMIZE_ROUTE', { type: 'OPTIMIZE_ROUTE', target: null }],
  ['APPROVE_ROUTE', { type: 'APPROVE_ROUTE', target: { routePlanId: 91 } }],
  ['APPROVE_PLAN', { type: 'APPROVE_PLAN', target: { loadPlanId: 7 } }],
  ['APPROVE_CLAIM', { type: 'APPROVE_CLAIM', target: { claimId: 5 } }],
])('a %s card becomes a card in the app', async (type, patch) => {
  stubBackend({ 'POST /api/assistant/messages': { body: reply('c-15', { proposal: { ...CARD, ...patch } }) } })

  await expect(askAssistant({ question: 'Làm việc này giúp tôi' }, APP)).resolves.toMatchObject({ kind: 'text', proposal: { type } })
})

test('a RUN_OPTIMIZATION card becomes a card in the app', async () => {
  stubBackend({ 'POST /api/assistant/messages': { body: reply('c-16', { proposal: { ...CARD, type: 'RUN_OPTIMIZATION', target: null } }) } })

  await expect(askAssistant({ question: 'Tối ưu xếp hàng cho chuyến này' }, APP)).resolves.toMatchObject({ kind: 'text', text: 'Gói Pro giá 3.500.000 đ mỗi tháng.', proposal: { type: 'RUN_OPTIMIZATION', target: null } })
})

test.each([
  ['an APPROVE_ROUTE card without the route plan id', { ...CARD, target: null }],
  ['an APPROVE_ROUTE card with the id of another thing', { ...CARD, target: { loadPlanId: 7 } }],
  ['an APPROVE_ROUTE card with a malformed route plan id', { ...CARD, target: { routePlanId: 'abc' } }],
  ['a card of an unknown type', { ...CARD, type: 'CANCEL_TRIP' }],
  ['a card with a malformed trip id', { ...CARD, tripId: 'abc' }],
])('%s leaves the answer as plain text', async (_name, proposal) => {
  stubBackend({ 'POST /api/assistant/messages': { body: reply('c-17', { proposal }) } })

  await expect(askAssistant({ question: 'Duyệt tuyến B của chuyến này' }, APP)).resolves.toMatchObject({ kind: 'text', text: 'Gói Pro giá 3.500.000 đ mỗi tháng.', proposal: null })
})

test('on a public page a one-job card is ignored', async () => {
  stubBackend({ 'POST /api/assistant/public/messages': { body: reply('c-18', { proposal: CARD }) } })

  await expect(askAssistant({ question: 'Công ty mình có 12 xe thì nên chọn gói nào?' }, PUBLIC)).resolves.toMatchObject({ kind: 'text', proposal: null })
})
