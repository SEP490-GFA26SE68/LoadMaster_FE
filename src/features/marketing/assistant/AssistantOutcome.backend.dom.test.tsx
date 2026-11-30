import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSyncExternalStore } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeReply } from '@/test/fake-backend'
import type { Role } from '@/types/user'
import { AppAssistant } from './AppAssistant'
import { OUTCOME_RETRY_MS } from './assistant-api'
import { assistantSession } from './assistant-session'
import { AssistantSignedIn } from './AssistantSignedIn'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['assistant']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'assistant',
}))

type MockUser = { id: string; fullName: string; email: string; role: Role; status: 'active'; subscriptionExpired?: boolean }

const auth = vi.hoisted(() => ({ user: null as MockUser | null, signOut: () => {}, refreshUser: () => {} }))

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => auth,
  useAuthSafe: () => auth,
}))

/**
 * Kết cục của thẻ đề xuất báo về máy chủ (`POST /api/assistant/conversations/{hội thoại}/cards/{thẻ}/outcome`): **gửi rồi quên** — thẻ không chờ nó, không bao giờ
 * hiện lỗi của nó. Báo khi mọi yêu cầu xong (`DONE` / `PARTIAL` / `FAILED`, mỗi dòng lỗi kèm vị trí trên thẻ và mã lỗi) hay người dùng bấm Bỏ qua (`DISMISSED`); việc chạy bị
 * dừng vì đăng xuất, "Bắt đầu lại" hay đổi người thì không báo. Máy chủ cũ không gửi mã thẻ thì không báo gì.
 */
const ANSWER = { timeout: 4000 }
const PANEL = { timeout: 10_000 }
const TRIP = 'TRIP-2026-1101'
const ASSIGN = '/api/trips/14/delivery-requirements/'
const OUTCOME = '/api/assistant/conversations/c_1/cards/k_1/outcome'
const CONFIRM = { name: 'Xác nhận đưa vào chuyến' }

window.matchMedia ??= (query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
})

let authVersion = 0
const authListeners = new Set<() => void>()
function signInAs(next: MockUser | null) {
  auth.user = next
  authVersion += 1
  act(() => authListeners.forEach((listener) => listener()))
}
function useAuthVersion() {
  useSyncExternalStore((listener) => { authListeners.add(listener); return () => authListeners.delete(listener) }, () => authVersion)
}
function SignedIn() {
  useAuthVersion()
  return <AssistantSignedIn />
}
function Shell() {
  useAuthVersion()
  return <AppAssistant />
}

const person = (id: string, role: Role): MockUser => ({ id, fullName: 'Nguyễn Văn An', email: `${id.toLowerCase()}@longbinh.vn`, role, status: 'active' })

const LINES = [
  { requirementId: 31, customerName: 'Công ty An Phát', destination: 'Kho Bình Dương', deadline: '2026-11-28T15:00:00', packages: 2 },
  { requirementId: 32, customerName: 'Siêu thị Bách Hóa', destination: 'Quận 7, TP.HCM', deadline: null, packages: 5 },
  { requirementId: 33, customerName: 'Nhà sách Phương Nam', destination: 'Thủ Đức', deadline: '2026-11-29T09:30:00', packages: 1 },
]

afterEach(() => {
  cleanup()
  assistantSession.reset()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

beforeEach(() => {
  auth.user = null
})

type Options = {
  /** Số yêu cầu trên thẻ (tối đa 3). */
  lines?: number
  /** Mã thẻ máy chủ gửi; `null` là máy chủ cũ không gửi khoá `id`. */
  cardId?: string | null
  /** Mã yêu cầu bị máy chủ từ chối → mã HTTP (400 kèm `INVALID_DELIVERY_REQUIREMENT_TRANSITION`, khác thì phong bì không có mã). */
  refused?: Readonly<Record<string, number>>
  /** Mã yêu cầu mà lời gọi mất mạng (`fetch` ném `TypeError`). */
  offline?: readonly string[]
  /** Giữ mọi lời gọi gửi yêu cầu vào chuyến tới `release(mã yêu cầu)`. */
  hold?: boolean
  /** Phản hồi của máy chủ cho lời báo kết cục. */
  outcome?: FakeReply
  /** Giữ lời báo kết cục tới `releaseOutcome()`. */
  holdOutcome?: boolean
  /** Mọi lời báo kết cục đều mất mạng (`fetch` ném `TypeError`): `reportOutcome` thử lại một lần sau `OUTCOME_RETRY_MS`. */
  outcomeDown?: boolean
  /** Câu hỏi thứ hai (không kèm thẻ) được trả lời ở hội thoại này — máy chủ đã mở hội thoại mới giữa hai lượt. */
  secondConversation?: string
}

async function askForCard({
  lines = 2, cardId = 'k_1', refused = {}, offline = [], hold = false, outcome = { body: envelope(null) }, holdOutcome = false, outcomeDown = false, secondConversation,
}: Options = {}) {
  const proposal = { ...(cardId === null ? {} : { id: cardId }), type: 'ASSIGN_REQUIREMENTS', tripId: 14, tripCode: TRIP, backToDraft: false, items: LINES.slice(0, lines) }
  const routes = Object.fromEntries(
    LINES.map(({ requirementId }) => [
      `POST ${ASSIGN}${requirementId}`,
      refused[requirementId] === undefined
        ? { body: envelope({ id: requirementId }) }
        : {
            status: refused[requirementId],
            body: { success: false, ...(refused[requirementId] === 400 ? { code: 'INVALID_DELIVERY_REQUIREMENT_TRANSITION' } : {}), message: 'NullPointerException at TripService.java:88' },
          },
    ]),
  )
  let asked = 0
  const { calls } = stubBackend({
    'POST /api/assistant/messages': () => {
      asked += 1
      return asked > 1 && secondConversation !== undefined
        ? { body: envelope({ conversationId: secondConversation, replyId: 'r_2', reply: 'Câu trả lời thứ hai.', uiActions: [], links: [], handoff: { offered: false, ticketCode: null }, proposal: null }) }
        : {
            body: envelope({ conversationId: 'c_1', replyId: 'r_1', reply: 'Mình đã soạn thẻ, bạn kiểm rồi bấm Xác nhận nhé.', uiActions: [], links: [], handoff: { offered: false, ticketCode: null }, proposal }),
          }
    },
    ...routes,
    [`POST ${OUTCOME}`]: outcome,
  })
  const sent: string[] = []
  const gates = new Map<string, () => void>()
  const gate = (id: string) => new Promise<void>((resolve) => gates.set(id, resolve))
  let outcomeRequests = 0
  let releaseOutcome = () => {}
  const outcomeHeld = new Promise<void>((resolve) => { releaseOutcome = resolve })
  const respond = globalThis.fetch
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    const { pathname } = new URL(String(args[0]))
    if (pathname.startsWith(ASSIGN)) {
      const id = pathname.slice(ASSIGN.length)
      sent.push(id)
      if (hold) await gate(id)
      if (offline.includes(id)) throw new TypeError('Failed to fetch')
    }
    if (pathname === OUTCOME) {
      outcomeRequests += 1
      if (holdOutcome) await outcomeHeld
      if (outcomeDown) throw new TypeError('Failed to fetch')
    }
    return respond(...args)
  })
  auth.user = person('US-0002', 'dispatcher')
  const router = createMemoryRouter([{ path: '*', element: <Shell /> }], { initialEntries: ['/chuyen'] })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <SignedIn />
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  )
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  const dialog = await screen.findByRole('dialog', { name: 'Lumo' }, PANEL)
  await user.type(within(dialog).getByRole('textbox', { name: 'Câu hỏi của bạn' }), `Đưa các yêu cầu đang chờ vào chuyến ${TRIP}{Enter}`)
  await within(dialog).findByText('Mình đã soạn thẻ, bạn kiểm rồi bấm Xác nhận nhé.', {}, ANSWER)
  return {
    user, router, calls, sent, releaseOutcome, outcomeRequests: () => outcomeRequests,
    release: (...ids: string[]) => ids.forEach((id) => gates.get(id)?.()),
    card: () => within(screen.getByRole('group', { name: /^Đưa \d+ yêu cầu giao vào chuyến / })),
  }
}

/** Các lời báo kết cục đã tới máy chủ (đường dẫn và nội dung). */
const outcomes = (calls: readonly { path: string; body: unknown }[]) => calls.filter((call) => call.path.endsWith('/outcome')).map(({ path, body }) => ({ path, body }))

/** Để mọi lời hứa đang chờ chạy hết. */
const quiet = () => act(() => new Promise((resolve) => setTimeout(resolve, 40)))

test('every requirement in: one DONE outcome for this card of this conversation, sent after the last requirement', async () => {
  const { user, card, calls } = await askForCard()

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)).toStrictEqual([{ path: OUTCOME, body: { status: 'DONE', okCount: 2, failures: [] } }])
  expect(calls.map((call) => call.path)).toStrictEqual(['/api/assistant/messages', `${ASSIGN}31`, `${ASSIGN}32`, OUTCOME])
})

test('one of three refused: PARTIAL, the failure at its position on the card with the code of the server and not a word of its message', async () => {
  const { user, card, calls } = await askForCard({ lines: 3, refused: { 32: 400 } })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/3 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)[0]?.body).toStrictEqual({ status: 'PARTIAL', okCount: 2, failures: [{ itemIndex: 1, code: 'INVALID_DELIVERY_REQUIREMENT_TRANSITION' }] })
  expect(JSON.stringify(outcomes(calls))).not.toContain('NullPointer')
})

test('every requirement refused: FAILED, each failure with its own code (a refusal without a code carries the code of its HTTP status)', async () => {
  const { user, card, calls } = await askForCard({ refused: { 31: 500, 32: 409 } })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 0/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)[0]?.body).toStrictEqual({
    status: 'FAILED',
    okCount: 0,
    failures: [{ itemIndex: 0, code: 'SERVER_ERROR' }, { itemIndex: 1, code: 'CONFLICT' }],
  })
})

test('the network going down on the second of three: PARTIAL with the one that met it, and the third (never sent) is not counted anywhere', async () => {
  const { user, card, calls, sent } = await askForCard({ lines: 3, offline: ['32'] })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 1/3 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(sent).toStrictEqual(['31', '32'])
  expect(outcomes(calls)[0]?.body).toStrictEqual({ status: 'PARTIAL', okCount: 1, failures: [{ itemIndex: 1, code: 'NETWORK_ERROR' }] })
})

test('pressing twice in the same instant still reports once', async () => {
  const { card, calls, user } = await askForCard()
  const button = card().getByRole('button', CONFIRM)

  await user.dblClick(button)

  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await quiet()
  expect(outcomes(calls)).toHaveLength(1)
})

test('"Bỏ qua" reports DISMISSED at once, with nothing counted, and sends nothing else', async () => {
  const { user, card, calls, sent } = await askForCard()

  await user.click(card().getByRole('button', { name: 'Bỏ qua' }))

  expect(card().getByRole('status')).toHaveTextContent('Đã bỏ qua đề xuất này.')
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)).toStrictEqual([{ path: OUTCOME, body: { status: 'DISMISSED', okCount: 0, failures: [] } }])
  expect(sent).toStrictEqual([])
})

test('an older server that sends no card id: the card still runs and is skipped as before, and nothing is reported', async () => {
  const first = await askForCard({ cardId: null })
  await first.user.click(first.card().getByRole('button', CONFIRM))
  expect(await first.card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await quiet()
  expect(outcomes(first.calls)).toStrictEqual([])
  cleanup()
  assistantSession.reset()

  const second = await askForCard({ cardId: null })
  await second.user.click(second.card().getByRole('button', { name: 'Bỏ qua' }))
  expect(second.card().getByRole('status')).toHaveTextContent('Đã bỏ qua đề xuất này.')
  await quiet()
  expect(outcomes(second.calls)).toStrictEqual([])
})

test('signing out while it runs: no outcome is reported, for nobody', async () => {
  const { user, card, calls, sent, release } = await askForCard({ hold: true })
  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  signInAs(null)
  release('31', '32')
  await quiet()

  expect(sent).toStrictEqual(['31'])
  expect(outcomes(calls)).toStrictEqual([])
})

test('"Bắt đầu lại" while it runs: no outcome is reported', async () => {
  const { user, calls, sent, release } = await askForCard({ hold: true })
  await user.click(within(screen.getByRole('group', { name: /^Đưa 2 yêu cầu/ })).getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  await user.click(screen.getByRole('button', { name: 'Bắt đầu lại' }))
  release('31', '32')
  await quiet()

  expect(outcomes(calls)).toStrictEqual([])
})

test('another person signing in while it runs: no outcome is reported for the person who left', async () => {
  const { user, card, calls, sent, release } = await askForCard({ hold: true })
  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  signInAs(person('US-0003', 'dispatcher'))
  release('31', '32')
  await quiet()

  expect(outcomes(calls)).toStrictEqual([])
})

/**
 * Gửi rồi quên: thẻ nói xong và Lumo mở chuyến mà không chờ máy chủ nhận lời báo; lời báo hỏng (404, 500) không hiện gì cho người dùng và không làm hỏng thẻ.
 */
test('the card does not wait for the report: "2/2" is said and the trip opens while the server has not answered it yet', async () => {
  const { user, card, router, outcomeRequests, releaseOutcome } = await askForCard({ holdOutcome: true })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await waitFor(() => expect(router.state.location.pathname).toBe(`/chuyen/${TRIP}`), ANSWER)
  // Lời báo đã đi (đang chờ máy chủ trả lời), và thẻ đã xong, chuyến đã mở mà không chờ nó
  expect(outcomeRequests()).toBe(1)
  releaseOutcome()
  await quiet()
})

test.each([
  ['a conversation or card the server does not know (404)', { status: 404, body: { success: false, message: 'Not found' } }],
  ['a server error (500)', { status: 500, body: { success: false, message: 'NullPointerException at X.java:1' } }],
])('%s: nothing about it on screen — the card, the log and the alerts say only what they said without it', async (_name, outcome) => {
  const { user, card, calls } = await askForCard({ outcome })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  await quiet()
  expect(card().getByRole('status')).toHaveTextContent(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByText(/NullPointer|Not found/)).not.toBeInTheDocument()
  expect(within(screen.getByRole('log')).queryByText(/Chưa trả lời được/)).not.toBeInTheDocument()
})

/** Chờ qua lần thử lại của `reportOutcome` (thời gian thật: `userEvent` và hàng đợi của Query không đi cùng đồng hồ giả). */
const pastRetry = () => act(() => new Promise((resolve) => setTimeout(resolve, OUTCOME_RETRY_MS + 300)))

/**
 * Mất mạng ở lời báo thì thử lại một lần sau một lúc — và lần đó chỉ đi khi người đăng nhập vẫn là người đã bấm: `api()` lấy token lúc gửi, nên người đã đăng xuất
 * hay người khác đã vào thì lời báo sẽ đi không token hay mang token của người khác.
 */
test('the network down on the report: the same person is still there after the wait, so it is tried once more', async () => {
  const { user, card, outcomeRequests } = await askForCard({ outcomeDown: true })

  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(outcomeRequests()).toBe(1), ANSWER)
  await pastRetry()

  expect(outcomeRequests()).toBe(2)
})

test.each([
  ['signing out', () => signInAs(null)],
  ['another person signing in', () => signInAs(person('US-0003', 'dispatcher'))],
])('the network down on the report and %s during the wait: the second try never goes out', async (_name, leave) => {
  const { user, card, outcomeRequests } = await askForCard({ outcomeDown: true })
  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(outcomeRequests()).toBe(1), ANSWER)

  leave()
  await pastRetry()

  expect(outcomeRequests()).toBe(1)
})

/**
 * Kết cục báo tới hội thoại **của thẻ** (ghi trên mục lúc câu trả lời về), không tới hội thoại hiện tại của phiên: máy chủ có thể đã mở hội thoại mới giữa hai lượt
 * (hội thoại cũ bị từ chối), và thẻ cũ vẫn bấm được.
 */
test.each([
  ['Xác nhận', CONFIRM, { status: 'DONE', okCount: 2, failures: [] }],
  ['Bỏ qua', { name: 'Bỏ qua' }, { status: 'DISMISSED', okCount: 0, failures: [] }],
])('%s on a card of an earlier conversation reports to that conversation, not to the one the session is in by now', async (_name, button, body) => {
  const { user, card, calls } = await askForCard({ secondConversation: 'c_2' })
  const dialog = within(await screen.findByRole('dialog', { name: 'Lumo' }))
  await user.type(dialog.getByRole('textbox', { name: 'Câu hỏi của bạn' }), 'Còn gì nữa không?{Enter}')
  await dialog.findByText('Câu trả lời thứ hai.', {}, ANSWER)
  expect(assistantSession.conversationId('app')).toBe('c_2')

  await user.click(card().getByRole('button', button))

  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)).toStrictEqual([{ path: OUTCOME, body }])
})
