import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSyncExternalStore } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import type { Role } from '@/types/user'
import { AppAssistant } from './AppAssistant'
import { assistantSession } from './assistant-session'
import { AssistantSignedIn } from './AssistantSignedIn'
import { registerViewer, unregisterViewer, type ViewerHandle } from './viewer-bridge'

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
 * Thẻ một việc của Lumo: tối ưu tuyến, duyệt tuyến, duyệt phương án xếp hàng, duyệt tài xế. Máy chủ chỉ soạn thẻ; **không gì được ghi cho tới khi người dùng bấm Xác nhận**. Bấm thì màn gọi
 * API sẵn có của màn tương ứng bằng quyền của chính người đó, **đúng một lần** (bốn đường dẫn ở `ACTIONS`). Backend giả giữ lời gọi tới `release()` để test kiểm thứ tự và số lần.
 */
const ANSWER = { timeout: 4000 }
/** Khung chat là chunk lười: lần mở đầu tiên của tệp phải tải và biên dịch cả cây của nó, lâu hơn một câu trả lời khi máy đang bận. */
const PANEL = { timeout: 10_000 }
const TRIP = 'TRIP-2026-1101'
const OUTCOME = '/api/assistant/conversations/c-1/cards/k-1/outcome'

type CardType = 'OPTIMIZE_ROUTE' | 'APPROVE_ROUTE' | 'APPROVE_PLAN' | 'APPROVE_CLAIM'
const TYPES: readonly CardType[] = ['OPTIMIZE_ROUTE', 'APPROVE_ROUTE', 'APPROVE_PLAN', 'APPROVE_CLAIM']

/** Lời gọi mà mỗi loại thẻ phải gửi: đúng một, đúng đường dẫn, phương thức POST. */
const ACTIONS: Readonly<Record<CardType, string>> = {
  OPTIMIZE_ROUTE: '/api/trips/14/optimize-route',
  APPROVE_ROUTE: '/api/route-plans/91/approve',
  APPROVE_PLAN: '/api/load-plans/7/approve',
  APPROVE_CLAIM: '/api/trips/14/claims/5/approve',
}
const TITLES: Readonly<Record<CardType, string>> = {
  OPTIMIZE_ROUTE: `Tối ưu tuyến đường cho chuyến ${TRIP}`,
  APPROVE_ROUTE: `Duyệt tuyến cho chuyến ${TRIP}`,
  APPROVE_PLAN: `Duyệt phương án xếp hàng cho chuyến ${TRIP}`,
  APPROVE_CLAIM: `Duyệt tài xế nhận chuyến ${TRIP}`,
}
const CONFIRMS: Readonly<Record<CardType, string>> = {
  OPTIMIZE_ROUTE: 'Xác nhận tối ưu tuyến',
  APPROVE_ROUTE: 'Xác nhận duyệt tuyến',
  APPROVE_PLAN: 'Xác nhận duyệt phương án',
  APPROVE_CLAIM: 'Xác nhận duyệt tài xế',
}
const DONE: Readonly<Record<CardType, string>> = {
  OPTIMIZE_ROUTE: `Đã tối ưu tuyến cho chuyến ${TRIP}.`,
  APPROVE_ROUTE: `Đã duyệt tuyến cho chuyến ${TRIP}.`,
  APPROVE_PLAN: `Đã duyệt phương án xếp hàng cho chuyến ${TRIP}.`,
  APPROVE_CLAIM: `Đã duyệt tài xế cho chuyến ${TRIP}.`,
}
/** Thẻ như máy chủ soạn (B6): mỗi loại một `target` và một cảnh báo đúng việc của nó. */
const CARDS: Readonly<Record<CardType, Record<string, unknown>>> = {
  OPTIMIZE_ROUTE: { type: 'OPTIMIZE_ROUTE', target: null, warning: null, details: [{ code: 'STOPS', value: '5' }] },
  APPROVE_ROUTE: { type: 'APPROVE_ROUTE', target: { routePlanId: 91 }, warning: 'STALES_PLANS', details: [{ code: 'OPTION', value: 'B' }] },
  APPROVE_PLAN: { type: 'APPROVE_PLAN', target: { loadPlanId: 7 }, warning: 'NO_UNDO', details: [{ code: 'OPTION', value: 'A' }] },
  APPROVE_CLAIM: { type: 'APPROVE_CLAIM', target: { claimId: 5 }, warning: null, details: [{ code: 'DRIVER', value: 'Trần Văn Bình' }] },
}
window.matchMedia ??= (query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
})

/**
 * Đổi người đăng nhập (hay đăng xuất) giữa chừng: `auth` là đối tượng giả, nên cần báo cho cây vẽ lại — phần tử của route đứng yên nên
 * mỗi phần của cây (`useAuthVersion`) đăng ký một kho nhỏ và vẽ lại mỗi lần đổi.
 */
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

const person = (id: string, role: Role, email = `${id.toLowerCase()}@longbinh.vn`): MockUser => ({ id, fullName: 'Nguyễn Văn An', email, role, status: 'active' })

const EDITS_PENDING = 'Khung 3D đang ở chế độ Chỉnh sửa hoặc có bản chỉnh chưa duyệt. Duyệt hoặc hoàn tác bản chỉnh, bấm Xem, rồi bấm lại.'
const UNKNOWN = 'Mất kết nối hoặc máy chủ phản hồi quá lâu, nên app chưa biết lệnh đã được thực hiện hay chưa. Kiểm tra chuyến trước khi bấm lại.'
const NO_PERMISSION = 'Tài khoản của bạn không có quyền thực hiện việc này, nên thẻ chỉ để xem.'
const DISMISS = { name: 'Bỏ qua' }
const READING = 'Đang đọc thứ tự điểm giao của chuyến…'

/** Planner bản máy chủ đang mở (đăng ký với cầu nối của trợ lý), có hay không bản chỉnh chưa duyệt. */
const planner = (state: { mode?: 'view' | 'edit'; hasEdits?: boolean; loadPlanId?: number }): ViewerHandle => ({
  tripCode: TRIP, loadPlanId: state.loadPlanId ?? 7, selectedPackageCode: null, mode: state.mode ?? 'view', hasEdits: state.hasEdits ?? false, totalSteps: 0,
  placementIdOf: () => null, select: () => {}, setCameraPreset: () => {}, setStep: () => {}, setColorMode: () => {}, setLeftTab: () => {},
})

let media: MatchMediaControl | undefined

beforeEach(() => {
  auth.user = null
})

afterEach(() => {
  cleanup()
  unregisterViewer()
  assistantSession.reset()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  media?.restore()
  media = undefined
})

type Options = {
  type?: CardType
  role?: Role
  at?: string
  /** Khoá ghi đè lên thẻ máy chủ soạn (`details`, `warning`, `nextSteps`, `creditCost`…). */
  card?: Record<string, unknown>
  /** Giữ lời gọi việc của thẻ tới `release()`. */
  hold?: boolean
  /** Máy chủ từ chối việc của thẻ: mã HTTP và mã lỗi của phong bì (`null`: phong bì không có mã). */
  refused?: { status: number; code: string | null }
  /** Lời gọi việc của thẻ mất mạng (`fetch` ném `TypeError`); lời gọi vẫn được tính là đã đi. */
  offline?: boolean
  /** Lời gọi việc của thẻ hết giờ chờ (client huỷ lượt gọi, app đổi thành `TIMEOUT`): các hẹn giờ 15 / 60 giây của client chạy ngay. */
  timeout?: boolean
  /** Bỏ mã thẻ (`id`) như máy chủ cũ: thẻ vẫn chạy, không báo kết cục. */
  noCardId?: boolean
  /** Thứ tự điểm của đề xuất tuyến 91 (điểm của chuyến là 1 → 2 → 3); `null`: máy chủ không đọc được các đề xuất. */
  proposed?: readonly number[] | null
}

/** Hai lượt đọc của thẻ duyệt tuyến để đặt thứ tự đang có cạnh thứ tự mới. */
const READS = ['/api/trips/14/detail', '/api/trips/14/route-plans']
const STOPS = ['Siêu thị Dĩ An', 'Kho Thủ Đức', 'Cửa hàng Biên Hoà']

async function askForCard({ type = 'APPROVE_ROUTE', role = 'dispatcher', at = '/chuyen', card = {}, hold = false, refused, offline = false, timeout = false, noCardId = false, proposed = [1, 2, 3] }: Options = {}) {
  const proposal = { ...(noCardId ? {} : { id: 'k-1' }), tripId: 14, tripCode: TRIP, tripName: '', backToDraft: false, creditCost: null, creditBalance: null, nextSteps: [], ...CARDS[type], ...card }
  const ok = (path: string) => {
    if (path === '/api/load-plans/7/approve') return { body: envelope({ id: 7, tripId: 14, approved: true }) }
    if (path === '/api/trips/14/optimize-route') return { body: envelope({ jobUuid: 'route-job-1', status: 'PENDING' }) }
    return { body: envelope(null) }
  }
  const reply = (path: string) => refused === undefined
    ? ok(path)
    : { status: refused.status, body: { success: false, ...(refused.code === null ? {} : { code: refused.code }), message: 'NullPointerException at RoutePlanService.java:88' } }
  const { calls } = stubBackend({
    'POST /api/assistant/messages': {
      body: envelope({ conversationId: 'c-1', reply: 'Mình đã soạn thẻ, bạn kiểm rồi bấm Xác nhận nhé.', uiActions: [], links: [], handoff: { offered: false, ticketCode: null }, proposal }),
    },
    ...Object.fromEntries(Object.values(ACTIONS).map((path) => [`POST ${path}`, reply(path)])),
    'GET /api/trips/route-optimization-jobs/route-job-1': {
      body: envelope({ jobUuid: 'route-job-1', status: 'COMPLETED', runId: 'run-1', failureCode: null, nextAttemptAt: null, attemptCount: 0 }),
    },
    [`POST ${OUTCOME}`]: { body: envelope(null) },
    'GET /api/trips/14/detail': {
      body: envelope({
        trip: { id: 14, tripCode: TRIP, status: 'PLANNED' },
        stops: STOPS.map((stopName, index) => ({ id: index + 1, tripId: 14, stopSequence: index + 1, stopName, address: `Đường ${index + 1}`, latitude: null, longitude: null, status: 'PENDING' })),
      }),
    },
    'GET /api/trips/14/route-plans': proposed === null
      ? { status: 503, body: {} }
      : { body: { success: true, page: 0, size: 100, totalElements: 1, totalPages: 1, last: true, data: [{ id: 91, tripId: 14, planVersion: 1, totalDistanceMeters: 1000, totalDurationSeconds: 600, isActive: false, runId: 'run-1', candidateLabel: 'B', objective: 'SHORTEST', approved: false, orderedStops: proposed, deadlineMissedCount: 0, createdAt: '2027-01-04T09:00:00' }] } },
  })
  // Lời gọi việc của thẻ theo lúc chúng tới máy chủ giả; giữ tới `release` nếu cần
  const sent: string[] = []
  let release = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  const respond = globalThis.fetch
  if (timeout) {
    // Hẹn giờ của client (15 giây mặc định) chạy ngay; không trùng hẹn giờ khác của test
    const real = globalThis.setTimeout
    vi.stubGlobal('setTimeout', ((handler: TimerHandler, ms?: number, ...rest: unknown[]) => real(handler, ms === 15_000 || ms === 60_000 ? 0 : ms, ...rest)) as typeof setTimeout)
  }
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    const { pathname } = new URL(String(args[0]))
    if ((Object.values(ACTIONS) as string[]).includes(pathname)) {
      sent.push(pathname)
      if (hold) await held
      if (offline) throw new TypeError('Failed to fetch')
      if (timeout) {
        const signal = args[1]?.signal
        await new Promise<never>((_resolve, reject) => signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))
      }
    }
    return respond(...args)
  })
  auth.user = person('US-0002', role)
  const router = createMemoryRouter([{ path: '*', element: <Shell /> }], { initialEntries: [at] })
  // Hai truy vấn có sẵn trong cache (không ai đang xem): thẻ làm chúng hết hạn, như màn chuyến và bảng điều khiển
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(['trips', '14', 'backend-header'], {})
  client.setQueryData(['dashboard', 'summary'], {})
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <SignedIn />
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  )
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  const dialog = await screen.findByRole('dialog', { name: 'Lumo' }, PANEL)
  await user.type(within(dialog).getByRole('textbox', { name: 'Câu hỏi của bạn' }), `Làm việc này cho chuyến ${TRIP}{Enter}`)
  await within(dialog).findByText('Mình đã soạn thẻ, bạn kiểm rồi bấm Xác nhận nhé.', {}, ANSWER)
  // Thẻ duyệt tuyến đọc thứ tự điểm trước rồi nút mới bấm được
  await waitFor(() => expect(within(dialog).queryByText(READING)).not.toBeInTheDocument(), ANSWER)
  return {
    user, router, calls, sent, client, release,
    /** Thẻ trong khung chat (đọc lại mỗi lần: khung đóng rồi mở thì dựng lại). */
    card: () => within(screen.getByRole('group', { name: TITLES[type] })),
    confirm: () => ({ name: CONFIRMS[type] }),
  }
}

/** Các truy vấn của chuyến và bảng điều khiển đã bị đánh dấu cũ — việc làm mới đã chạy. */
const refreshed = (client: QueryClient) => [['trips', '14', 'backend-header'], ['dashboard', 'summary']].every((key) => client.getQueryState(key)?.isInvalidated === true)

const pathOf = (router: ReturnType<typeof createMemoryRouter>) => router.state.location.pathname

/** Để mọi lời hứa đang chờ chạy hết. */
const quiet = () => act(() => new Promise((resolve) => setTimeout(resolve, 40)))

const entry = () => {
  const found = assistantSession.get().entries.find((candidate) => candidate.kind === 'ai')
  if (found?.kind !== 'ai') throw new Error('ai entry expected')
  return found
}

/** Các lời báo kết cục đã tới máy chủ (đường dẫn và nội dung). */
const outcomes = (calls: readonly { path: string; body: unknown }[]) => calls.filter((call) => call.path.endsWith('/outcome')).map(({ path, body }) => ({ path, body }))

test.each(TYPES)('a %s card shows its title, its detail lines and the two buttons — and sends nothing until a button is pressed', async (type) => {
  const { card, calls, sent, confirm } = await askForCard({ type, card: { tripName: 'Tuyến Bình Dương sáng' } })

  expect(screen.getByRole('group', { name: TITLES[type] })).toBeInTheDocument()
  expect(card().getByText('Tuyến Bình Dương sáng')).toBeInTheDocument()
  expect(card().getByRole('button', confirm())).toBeEnabled()
  expect(card().getByRole('button', DISMISS)).toBeEnabled()
  expect(card().getByText(/^Soạn lúc \d{2}:\d{2}/)).toBeInTheDocument()

  await quiet()
  expect(sent).toStrictEqual([])
  // Thẻ duyệt tuyến chỉ đọc thêm thứ tự điểm; không thẻ nào ghi gì
  expect(calls.filter((call) => call.method !== 'GET').map((call) => call.path)).toStrictEqual(['/api/assistant/messages'])
  expect(calls.filter((call) => call.method === 'GET').map((call) => call.path).sort()).toStrictEqual(type === 'APPROVE_ROUTE' ? READS : [])
})

test('an APPROVE_ROUTE card whose route changes the stop order shows the order now beside the new one before anything is sent', async () => {
  const { user, card, sent, confirm } = await askForCard({ proposed: [2, 1, 3] })

  const table = within(card().getByRole('table', { name: 'So thứ tự cũ và mới' }))
  expect(table.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent))).toStrictEqual([
    [STOPS[0], `${STOPS[1]}Đổi chỗ, trước là điểm 2`],
    [STOPS[1], `${STOPS[0]}Đổi chỗ, trước là điểm 1`],
    [STOPS[2], STOPS[2]],
  ])
  expect(card().getByText('Duyệt tuyến này là chuyến giao theo thứ tự mới bên dưới.')).toBeInTheDocument()
  expect(sent).toStrictEqual([])

  await user.click(card().getByRole('button', confirm()))
  expect(await card().findByText(DONE.APPROVE_ROUTE, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual([ACTIONS.APPROVE_ROUTE])
  expect(card().queryByRole('table')).not.toBeInTheDocument()
})

test('an APPROVE_ROUTE card whose route keeps the stop order says so, without a table', async () => {
  const { card, confirm } = await askForCard()

  expect(card().getByText('Thứ tự điểm giao giữ nguyên.')).toBeInTheDocument()
  expect(card().queryByRole('table')).not.toBeInTheDocument()
  expect(card().getByRole('button', confirm())).toBeEnabled()
})

test.each([
  ['the proposals cannot be read', { proposed: null }],
  ['the proposal is no longer listed', { card: { target: { routePlanId: 92 } } }],
])('an APPROVE_ROUTE card says it does not know the new order when %s, and leaves the choice to the person', async (_case, options) => {
  const { card, confirm } = await askForCard(options)

  expect(card().getByText('Chưa đọc được thứ tự điểm giao của tuyến này. Tuyến có thể đổi thứ tự giao: xem ở Chi tiết chuyến trước khi xác nhận.')).toBeInTheDocument()
  expect(card().queryByText('Thứ tự điểm giao giữ nguyên.')).not.toBeInTheDocument()
  expect(card().getByRole('button', confirm())).toBeEnabled()
})

test('an APPROVE_ROUTE card for a proposal made before the stops changed cannot be confirmed and says why', async () => {
  const { card, sent, confirm } = await askForCard({ proposed: [1, 2] })

  const button = card().getByRole('button', confirm())
  expect(button).toBeDisabled()
  expect(button).toHaveAccessibleDescription(/Điểm giao của chuyến đã thay đổi sau lần tối ưu này nên không duyệt được nữa/)
  expect(card().getByRole('button', DISMISS)).toBeEnabled()
  expect(sent).toStrictEqual([])
})

test.each(TYPES)('Xác nhận on a %s card makes exactly one call, to the endpoint of that job, says it is done and opens the trip', async (type) => {
  const { user, card, calls, sent, router, confirm } = await askForCard({ type })

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(DONE[type], {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByRole('button', confirm())).not.toBeInTheDocument()
  expect(card().queryByRole('button', DISMISS)).not.toBeInTheDocument()
  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${TRIP}`), ANSWER)
  expect(sent).toStrictEqual([ACTIONS[type]])
  expect(calls.filter((call) => call.method === 'POST' && call.path !== '/api/assistant/messages' && !call.path.endsWith('/outcome')).map((call) => call.path)).toStrictEqual([ACTIONS[type]])
})

test.each(TYPES)('a %s card reports one DONE outcome with one thing done, for this card of this conversation', async (type) => {
  const { user, card, calls, confirm } = await askForCard({ type })

  await user.click(card().getByRole('button', confirm()))

  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)).toStrictEqual([{ path: OUTCOME, body: { status: 'DONE', okCount: 1, failures: [] } }])
})

test.each(TYPES)('after a %s card the trips and the dashboard are marked old, so the screens load fresh data', async (type) => {
  const { user, card, client, confirm } = await askForCard({ type })
  expect(refreshed(client)).toBe(false)

  await user.click(card().getByRole('button', confirm()))
  await card().findByText(DONE[type], {}, ANSWER)

  expect(refreshed(client)).toBe(true)
})

test('pressing twice in the same instant sends the call once', async () => {
  const { card, sent, router, confirm } = await askForCard({ type: 'APPROVE_PLAN' })
  const button = card().getByRole('button', confirm())

  act(() => {
    fireEvent.click(button)
    fireEvent.click(button)
  })

  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${TRIP}`), ANSWER)
  expect(sent).toStrictEqual([ACTIONS.APPROVE_PLAN])
})

test('while it runs the card says so, has no button to press again, and the late result is shown once it arrives', async () => {
  const { user, card, sent, release, confirm } = await askForCard({ type: 'OPTIMIZE_ROUTE', hold: true })

  await user.click(card().getByRole('button', confirm()))
  await waitFor(() => expect(sent).toStrictEqual([ACTIONS.OPTIMIZE_ROUTE]), ANSWER)

  expect(card().getByRole('status')).toHaveTextContent('Đang tối ưu tuyến…')
  expect(card().queryByRole('button', confirm())).not.toBeInTheDocument()
  expect(card().queryByRole('button', DISMISS)).not.toBeInTheDocument()
  expect(screen.getByRole('log')).toHaveFocus()

  release()
  expect(await card().findByText(DONE.OPTIMIZE_ROUTE, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual([ACTIONS.OPTIMIZE_ROUTE])
})

test('closing the panel while it runs, and opening it again, neither resends nor loses the result', async () => {
  const { user, card, router, sent, release, confirm } = await askForCard({ type: 'APPROVE_ROUTE', hold: true })
  await user.click(card().getByRole('button', confirm()))
  await waitFor(() => expect(sent).toStrictEqual([ACTIONS.APPROVE_ROUTE]), ANSWER)

  await user.click(screen.getByRole('button', { name: 'Đóng trợ lý' }))
  expect(screen.queryByRole('dialog', { name: 'Lumo' })).not.toBeInTheDocument()
  release()
  await waitFor(() => expect(entry().run.status).toBe('done'), ANSWER)

  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  await screen.findByRole('dialog', { name: 'Lumo' }, PANEL)
  expect(card().getByText(DONE.APPROVE_ROUTE)).toBeInTheDocument()
  expect(card().queryByRole('button', confirm())).not.toBeInTheDocument()
  await quiet()
  expect(sent).toStrictEqual([ACTIONS.APPROVE_ROUTE])
  // Khung đã đóng lúc chạy nên Lumo không tự mở màn; còn nút Mở chuyến
  expect(pathOf(router)).toBe('/chuyen')
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toHaveAttribute('href', `/chuyen/${TRIP}`)
})

test.each(['/chuyen/14', `/chuyen/${TRIP}`, '/chuyen/14?tab=tuyen'])('at %s the call goes in but Lumo does not navigate and there is no "Mở chuyến"', async (at) => {
  const { user, card, router, sent, confirm } = await askForCard({ type: 'APPROVE_ROUTE', at })
  const before = router.state.location.pathname

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(DONE.APPROVE_ROUTE, {}, ANSWER)).toBeInTheDocument()
  await quiet()
  expect(sent).toStrictEqual([ACTIONS.APPROVE_ROUTE])
  expect(pathOf(router)).toBe(before)
  expect(card().queryByRole('link', { name: 'Mở chuyến' })).not.toBeInTheDocument()
})

test('on a phone the sheet closes before Lumo opens the trip', async () => {
  media = installMatchMedia({ '(max-width: 767.98px)': true })
  const { user, card, router, confirm } = await askForCard({ type: 'APPROVE_CLAIM' })

  await user.click(card().getByRole('button', confirm()))

  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${TRIP}`), ANSWER)
  expect(screen.queryByRole('dialog', { name: 'Lumo' })).not.toBeInTheDocument()
  expect(assistantSession.get().open).toBe(false)
})

/**
 * Máy chủ có định dẫn tiếp (`nextSteps`) thì sau khi xong người dùng ở lại với thẻ: Lumo không tự mở chuyến (việc dẫn tiếp là của bước sau). Thẻ nói bước tiếp bằng chữ của app, trước và sau khi bấm.
 */
test('a card with next steps lists them before and after, and Lumo does not open the trip when it is done', async () => {
  // Không mã thẻ (máy chủ cũ): không báo được kết cục nên chuỗi bước không tự gửi "Tiếp tục các bước còn lại" — máy chủ giả sẽ trả lại một thẻ y hệt; chuỗi bước có test riêng (`AssistantRunOptimization.backend.dom.test.tsx`)
  const { user, card, router, confirm } = await askForCard({ type: 'OPTIMIZE_ROUTE', noCardId: true, card: { nextSteps: ['APPROVE_ROUTE', 'RUN_OPTIMIZATION'] } })
  expect(card().getByText('Bước tiếp: Duyệt tuyến và Tối ưu xếp hàng.')).toBeInTheDocument()

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(DONE.OPTIMIZE_ROUTE, {}, ANSWER)).toBeInTheDocument()
  await quiet()
  expect(card().getByText('Bước tiếp: Duyệt tuyến và Tối ưu xếp hàng.')).toBeInTheDocument()
  expect(pathOf(router)).toBe('/chuyen')
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toHaveAttribute('href', `/chuyen/${TRIP}`)
})

test('a card with next steps that fails says no next steps once it is over', async () => {
  const { user, card, confirm } = await askForCard({ type: 'OPTIMIZE_ROUTE', card: { nextSteps: ['APPROVE_ROUTE'] }, refused: { status: 400, code: 'MISSING_STOP_COORDINATES' } })

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(/^Chưa thực hiện được:/, {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByText(/Bước tiếp/)).not.toBeInTheDocument()
})

test('the detail lines are written in the words and the number formats of the app', async () => {
  const { card } = await askForCard({
    type: 'APPROVE_ROUTE',
    card: {
      details: [
        { code: 'OPTION', value: 'B' }, { code: 'OBJECTIVE', value: 'AVOID_CONGESTION' }, { code: 'DISTANCE_KM', value: '42.5' }, { code: 'DURATION_MIN', value: '95' },
        { code: 'LATE_STOPS', value: '1' }, { code: 'STOPS', value: '5' }, { code: 'PACKAGES', value: '12' }, { code: 'VEHICLE', value: '51C-123.45' },
        { code: 'VOLUME_PERCENT', value: '82.5' }, { code: 'PLACED', value: '10' }, { code: 'UNPLACED', value: '2' },
        { code: 'DRIVER', value: 'Trần Văn Bình' }, { code: 'DEPARTURE', value: '2026-11-28T07:30:00' },
      ],
    },
  })

  const rows = Object.fromEntries(card().getAllByRole('term').map((term) => [term.textContent, term.nextElementSibling?.textContent]))
  expect(rows).toStrictEqual({
    'Phương án': 'B',
    'Mục tiêu': 'Tránh tắc đường',
    'Quãng đường': '42,5 km',
    'Thời gian': '95 phút',
    'Điểm trễ hạn': '1 điểm giao',
    'Điểm giao': '5 điểm giao',
    'Kiện': '12 kiện',
    'Xe': '51C-123.45',
    'Thể tích dùng': '82,5%',
    'Kiện đã xếp': '10 kiện',
    'Kiện chưa xếp': '2 kiện',
    'Tài xế': 'Trần Văn Bình',
    'Xuất phát': '07:30 28/11/2026',
  })
})

test('a detail line the app does not know is not drawn, and a card with none draws no list', async () => {
  const { card } = await askForCard({ type: 'APPROVE_ROUTE', card: { details: [{ code: 'WEATHER', value: 'nắng' }, { code: 'OBJECTIVE', value: 'CHEAPEST' }, { code: 'OPTION', value: 'C' }] } })

  expect(card().getAllByRole('term').map((term) => term.textContent)).toStrictEqual(['Phương án'])
  expect(card().queryByText(/nắng|CHEAPEST/)).not.toBeInTheDocument()
})

test('a card with no detail lines draws no list at all', async () => {
  const { card } = await askForCard({ type: 'OPTIMIZE_ROUTE', card: { details: [] } })

  expect(card().queryAllByRole('term')).toHaveLength(0)
})

test.each([
  ['STALES_PLANS', 'Duyệt tuyến sẽ làm các phương án xếp hàng của chuyến thành lỗi thời: bạn phải tối ưu xếp hàng và duyệt lại.'],
  ['BACK_TO_DRAFT', 'Việc này sẽ đưa chuyến về Nháp.'],
  ['NO_UNDO', 'Duyệt xong không hoàn tác được.'],
  ['USES_CREDIT', 'Việc này dùng credit của công ty.'],
])('the warning %s is said in the words of the app', async (warning, text) => {
  const { card } = await askForCard({ type: 'APPROVE_PLAN', card: { warning } })

  expect(card().getByText(text)).toBeInTheDocument()
})

test('a card with no warning, or one the app does not know, says no warning', async () => {
  const none = await askForCard({ type: 'APPROVE_CLAIM' })
  expect(none.card().queryByText(/hoàn tác|lỗi thời|Nháp|credit/)).not.toBeInTheDocument()
  cleanup()
  assistantSession.reset()

  const unknown = await askForCard({ type: 'APPROVE_CLAIM', card: { warning: 'EXPLODES' } })
  expect(unknown.card().queryByText(/EXPLODES|hoàn tác|lỗi thời|Nháp|credit/)).not.toBeInTheDocument()
})

test('the warning goes with the card when it is skipped', async () => {
  const { user, card } = await askForCard({ type: 'APPROVE_PLAN' })
  expect(card().getByText('Duyệt xong không hoàn tác được.')).toBeInTheDocument()

  await user.click(card().getByRole('button', DISMISS))

  expect(card().queryByText('Duyệt xong không hoàn tác được.')).not.toBeInTheDocument()
})

test('the credit cost is said with the balance when the server says it, without it when it does not', async () => {
  const withBalance = await askForCard({ type: 'OPTIMIZE_ROUTE', card: { creditCost: 2, creditBalance: 7 } })
  expect(withBalance.card().getByText('Lần chạy này dùng 2 credit · còn 7')).toBeInTheDocument()
  cleanup()
  assistantSession.reset()

  const noBalance = await askForCard({ type: 'OPTIMIZE_ROUTE', card: { creditCost: 2 } })
  expect(noBalance.card().getByText('Lần chạy này dùng 2 credit.')).toBeInTheDocument()
})

test('"Bỏ qua" sends nothing, leaves "Đã bỏ qua đề xuất này." and reports DISMISSED once', async () => {
  const { user, card, sent, calls, confirm } = await askForCard({ type: 'APPROVE_ROUTE' })

  await user.click(card().getByRole('button', DISMISS))

  expect(card().getByRole('status')).toHaveTextContent('Đã bỏ qua đề xuất này.')
  expect(card().queryByRole('button', confirm())).not.toBeInTheDocument()
  expect(card().queryByRole('button', DISMISS)).not.toBeInTheDocument()
  expect(card().queryAllByRole('term')).toHaveLength(0)
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)).toStrictEqual([{ path: OUTCOME, body: { status: 'DISMISSED', okCount: 0, failures: [] } }])
  expect(sent).toStrictEqual([])
})

test.each(['confirm', 'dismiss'] as const)('after the %s button the buttons are gone, so focus moves into the chat log and Esc still closes the panel', async (which) => {
  const { user, card, confirm } = await askForCard({ type: 'APPROVE_ROUTE', hold: true })

  await user.click(card().getByRole('button', which === 'confirm' ? confirm() : DISMISS))

  expect(screen.getByRole('log')).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog', { name: 'Lumo' })).not.toBeInTheDocument()
})

/**
 * Lỗi của máy chủ thành câu của app, không bao giờ chữ thô của máy chủ. Mã đã có trong `apiErrors` thì nói đúng mã đó; việc không thực hiện được thì thẻ không tự mở màn nào, mà có nút "Mở chuyến" để người dùng
 * kiểm; báo kết cục `FAILED` kèm đúng mã.
 */
test.each([
  ['APPROVE_ROUTE', 409, 'ROUTE_PLAN_ALREADY_APPROVED', 'Phương án tuyến này đã được duyệt.'],
  ['APPROVE_ROUTE', 400, 'ROUTE_PLAN_NOT_CANDIDATE', 'Chỉ duyệt được phương án tuyến A · B · C của lần tối ưu.'],
  ['OPTIMIZE_ROUTE', 400, 'MISSING_STOP_COORDINATES', 'Còn điểm giao chưa có toạ độ nên chưa tối ưu tuyến được.'],
  ['APPROVE_PLAN', 409, 'PLAN_STALE', 'Phương án đã lỗi thời vì xe hoặc kiện của chuyến đã đổi: tối ưu lại rồi mới duyệt được.'],
  ['APPROVE_PLAN', 409, 'PLAN_ALREADY_APPROVED', 'Phương án này đã được duyệt.'],
] as const)('a %s that the server refuses with %s %s says it in the words of the app, does not open the trip, and reports FAILED with that code', async (type, status, code, message) => {
  const { user, card, router, calls, confirm } = await askForCard({ type, refused: { status, code } })

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(`Chưa thực hiện được: ${message}`, {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByText(/NullPointer/)).not.toBeInTheDocument()
  expect(card().queryByText(DONE[type])).not.toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)).toStrictEqual([{ path: OUTCOME, body: { status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code }] } }])
  expect(JSON.stringify(outcomes(calls))).not.toContain('NullPointer')
  await quiet()
  expect(pathOf(router)).toBe('/chuyen')
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toHaveAttribute('href', `/chuyen/${TRIP}`)
})

test('a 500 with no code of its own is reported with the code of the transport, SERVER_ERROR, and the card says the general sentence of the app, never the raw server text', async () => {
  const { user, card, calls, confirm } = await askForCard({ type: 'APPROVE_CLAIM', refused: { status: 500, code: null } })

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText('Chưa thực hiện được: Máy chủ gặp lỗi. Thử lại sau.', {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByText(/NullPointer/)).not.toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)[0]?.body).toStrictEqual({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'SERVER_ERROR' }] })
})

test('a refusal still marks the screens old: "already approved" says they were out of date', async () => {
  const { user, card, client, confirm } = await askForCard({ type: 'APPROVE_ROUTE', refused: { status: 409, code: 'ROUTE_PLAN_ALREADY_APPROVED' } })

  await user.click(card().getByRole('button', confirm()))
  await card().findByText(/^Chưa thực hiện được:/, {}, ANSWER)

  expect(refreshed(client)).toBe(true)
})

/**
 * Mất mạng hay hết giờ chờ: lời gọi có thể đã tới máy chủ, nên thẻ **không nói là lỗi** mà nói thẳng app chưa biết việc đã làm chưa, và dặn kiểm tra chuyến trước khi bấm lại. Báo kết cục `FAILED` với mã `NETWORK_ERROR`.
 */
test('a call that never got an answer says the app does not know whether it went through, and offers the trip to check', async () => {
  const { user, card, router, sent, calls, confirm } = await askForCard({ type: 'APPROVE_PLAN', offline: true })

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(UNKNOWN, {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByText(/^Chưa thực hiện được:/)).not.toBeInTheDocument()
  expect(card().queryByText(DONE.APPROVE_PLAN)).not.toBeInTheDocument()
  expect(card().queryByRole('button', confirm())).not.toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)[0]?.body).toStrictEqual({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'NETWORK_ERROR' }] })
  await quiet()
  expect(sent).toStrictEqual([ACTIONS.APPROVE_PLAN])
  expect(pathOf(router)).toBe('/chuyen')
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toBeInTheDocument()
})

/**
 * Hết giờ chờ, và 502 / 503 / 504 không kèm mã nghiệp vụ (cổng hay máy chủ phía sau chết giữa chừng — việc có thể đã chạy xong): cùng câu "chưa biết" như mất mạng, và nút "Mở chuyến" để kiểm; báo `FAILED` kèm mã
 * app có (`TIMEOUT`; `SERVER_ERROR`). Mã nghiệp vụ thì là một lời từ chối rõ ràng; 500 không kèm mã là máy chủ nói nó lỗi.
 */
test.each(['OPTIMIZE_ROUTE', 'APPROVE_ROUTE'] as const)('a %s card whose call timed out says the app does not know, and reports TIMEOUT', async (type) => {
  const { user, card, router, sent, calls, confirm } = await askForCard({ type, timeout: true })

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(UNKNOWN, {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByText(/^Chưa thực hiện được:/)).not.toBeInTheDocument()
  expect(card().queryByText(DONE[type])).not.toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)[0]?.body).toStrictEqual({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'TIMEOUT' }] })
  await quiet()
  expect(sent).toStrictEqual([ACTIONS[type]])
  expect(pathOf(router)).toBe('/chuyen')
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toBeInTheDocument()
})

test.each([502, 503, 504])('a %s with no business code says the app does not know, offers the trip to check, and reports SERVER_ERROR', async (status) => {
  const { user, card, router, calls, confirm } = await askForCard({ type: 'APPROVE_PLAN', refused: { status, code: null } })

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(UNKNOWN, {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByText(/^Chưa thực hiện được:/)).not.toBeInTheDocument()
  expect(card().queryByText(/NullPointer/)).not.toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)[0]?.body).toStrictEqual({ status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'SERVER_ERROR' }] })
  await quiet()
  expect(pathOf(router)).toBe('/chuyen')
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toBeInTheDocument()
})

test('a 503 that carries a business code is an answer: the card says it in the words of the app, not "unknown"', async () => {
  const { user, card, calls, confirm } = await askForCard({ type: 'APPROVE_ROUTE', refused: { status: 503, code: 'ROUTE_PLAN_ALREADY_APPROVED' } })

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText('Chưa thực hiện được: Phương án tuyến này đã được duyệt.', {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByText(UNKNOWN)).not.toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)[0]?.body).toMatchObject({ failures: [{ itemIndex: 0, code: 'ROUTE_PLAN_ALREADY_APPROVED' }] })
})

/**
 * Quyền: nút Xác nhận chỉ hiện với người có quyền của màn tương ứng (Điều phối viên có cả bốn); không có thì thẻ vẫn cho xem chi tiết và có "Bỏ qua", kèm một dòng nói lý do — **không** có nút bấm không được.
 */
test.each([
  ['OPTIMIZE_ROUTE', 'warehouse'],
  ['APPROVE_ROUTE', 'warehouse'],
  ['APPROVE_PLAN', 'warehouse'],
  ['APPROVE_CLAIM', 'warehouse'],
  ['APPROVE_CLAIM', 'companyManager'],
  ['APPROVE_ROUTE', 'companyManager'],
] as const)('a %s card for a %s has no confirm button, says why, and still lets the user skip it', async (type, role) => {
  const { user, card, sent, confirm } = await askForCard({ type, role })

  expect(card().queryByRole('button', confirm())).not.toBeInTheDocument()
  expect(card().getByText(NO_PERMISSION)).toBeInTheDocument()
  expect(card().getAllByRole('term').length).toBeGreaterThan(0)
  expect(card().getByRole('button', DISMISS)).toBeEnabled()

  await user.click(card().getByRole('button', DISMISS))

  expect(card().getByRole('status')).toHaveTextContent('Đã bỏ qua đề xuất này.')
  expect(card().queryByText(NO_PERMISSION)).not.toBeInTheDocument()
  expect(sent).toStrictEqual([])
})

test.each(TYPES)('a dispatcher has the confirm button of a %s card and no line about permission', async (type) => {
  const { card, confirm } = await askForCard({ type })

  expect(card().getByRole('button', confirm())).toBeEnabled()
  expect(card().queryByText(NO_PERMISSION)).not.toBeInTheDocument()
})

/**
 * Việc làm phương án xếp hàng lỗi thời (duyệt tuyến: `STALES_PLANS`) hay đưa chuyến về Nháp (`BACK_TO_DRAFT`) không gửi khi Planner đang Chỉnh sửa hay còn bản chỉnh chưa duyệt — như thẻ đưa yêu cầu vào chuyến. Việc
 * khác thì không bị chặn.
 */
test.each([
  ['unapproved edits', { hasEdits: true }],
  ['edit mode', { mode: 'edit' as const }],
])('Xác nhận on a card that stales the plans while the 3D view has %s sends nothing and keeps the card; once they are gone it sends', async (_name, state) => {
  const { user, card, sent, confirm } = await askForCard({ type: 'APPROVE_ROUTE' })
  registerViewer(planner(state))

  await user.click(card().getByRole('button', confirm()))
  await quiet()

  expect(sent).toStrictEqual([])
  expect(card().getByRole('status')).toHaveTextContent(EDITS_PENDING)
  expect(card().getByRole('button', confirm())).toBeEnabled()
  expect(card().getByRole('button', DISMISS)).toBeEnabled()
  expect(entry().run.status).toBe('open')
  expect(screen.getByRole('log')).not.toHaveFocus()

  unregisterViewer()
  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(DONE.APPROVE_ROUTE, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual([ACTIONS.APPROVE_ROUTE])
  expect(card().queryByText(EDITS_PENDING)).not.toBeInTheDocument()
})

test('a card that sends the trip back to Draft is held back by the 3D view too', async () => {
  const { user, card, sent, confirm } = await askForCard({ type: 'OPTIMIZE_ROUTE', card: { warning: 'BACK_TO_DRAFT' } })
  registerViewer(planner({ hasEdits: true }))

  await user.click(card().getByRole('button', confirm()))
  await quiet()

  expect(sent).toStrictEqual([])
  expect(card().getByRole('status')).toHaveTextContent(EDITS_PENDING)
})

test('pressing again while the 3D view still blocks it puts the reason in the status region again, as a new element', async () => {
  const { user, card, sent, confirm } = await askForCard({ type: 'APPROVE_ROUTE' })
  registerViewer(planner({ mode: 'edit' }))

  await user.click(card().getByRole('button', confirm()))
  const first = card().getByText(EDITS_PENDING)
  await user.click(card().getByRole('button', confirm()))
  const second = card().getByText(EDITS_PENDING)

  expect(first).not.toBe(second)
  expect(first).not.toBeInTheDocument()
  expect(card().getAllByText(EDITS_PENDING)).toHaveLength(1)
  expect(sent).toStrictEqual([])
})

/**
 * Duyệt tuyến luôn chờ khung 3D: nó làm mọi phương án xếp hàng của chuyến lỗi thời, **dù máy chủ có gửi `warning` hay không** (trường tuỳ chọn, máy chủ cũ hay một thẻ khác có thể để trống).
 */
test.each([null, 'NO_UNDO', 'USES_CREDIT'])('approving a route with the warning %s is held back while the 3D view has unapproved edits', async (warning) => {
  const { user, card, sent, confirm } = await askForCard({ type: 'APPROVE_ROUTE', card: { warning } })
  registerViewer(planner({ hasEdits: true }))

  await user.click(card().getByRole('button', confirm()))
  await quiet()

  expect(sent).toStrictEqual([])
  expect(card().getByRole('status')).toHaveTextContent(EDITS_PENDING)
  expect(entry().run.status).toBe('open')
})

test('approving a route with no warning at all (the key missing) is held back by the edit mode too, and goes in once the 3D view is free', async () => {
  const { user, card, sent, confirm } = await askForCard({ type: 'APPROVE_ROUTE', card: { warning: undefined } })
  registerViewer(planner({ mode: 'edit' }))

  await user.click(card().getByRole('button', confirm()))
  await quiet()
  expect(sent).toStrictEqual([])

  unregisterViewer()
  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(DONE.APPROVE_ROUTE, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual([ACTIONS.APPROVE_ROUTE])
})

/**
 * Duyệt phương án mà Planner đang mở **chính phương án đó** với bản chỉnh chưa duyệt: Planner không bao giờ duyệt phương án nguồn khi còn bản chỉnh (chỉ duyệt bản nháp), nên thẻ cũng không — cùng câu
 * `editsPending`. Planner mở phương án khác, hay chỉ ở chế độ Chỉnh sửa mà chưa chỉnh gì, thì không chặn.
 */
test('approving a plan whose own unapproved edits are open in the 3D view sends nothing, says why, and goes in once the edits are gone', async () => {
  const { user, card, sent, confirm } = await askForCard({ type: 'APPROVE_PLAN' })
  registerViewer(planner({ loadPlanId: 7, hasEdits: true }))

  await user.click(card().getByRole('button', confirm()))
  await quiet()

  expect(sent).toStrictEqual([])
  expect(card().getByRole('status')).toHaveTextContent(EDITS_PENDING)
  expect(card().getByRole('button', confirm())).toBeEnabled()
  expect(entry().run.status).toBe('open')

  unregisterViewer()
  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(DONE.APPROVE_PLAN, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual([ACTIONS.APPROVE_PLAN])
})

test.each([
  ['edits of another plan', { loadPlanId: 8, hasEdits: true }],
  ['edit mode with no edit yet', { loadPlanId: 7, mode: 'edit' as const }],
  ['a plan open in view mode', { loadPlanId: 7 }],
])('approving a plan is not held back by %s in the 3D view', async (_name, state) => {
  const { user, card, sent, confirm } = await askForCard({ type: 'APPROVE_PLAN' })
  registerViewer(planner(state))

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(DONE.APPROVE_PLAN, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual([ACTIONS.APPROVE_PLAN])
})

test.each([
  ['a card with no warning', 'APPROVE_CLAIM', {}],
  ['a card that uses credit', 'OPTIMIZE_ROUTE', { warning: 'USES_CREDIT' }],
] as const)('%s is not held back by an unapproved edit of the 3D view', async (_name, type, patch) => {
  const { user, card, sent, confirm } = await askForCard({ type, card: patch })
  registerViewer(planner({ hasEdits: true, mode: 'edit' }))

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(DONE[type], {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual([ACTIONS[type]])
})

/**
 * Đăng xuất, đổi người hay "Bắt đầu lại" giữa lúc chạy: lời gọi đã đi bằng token người bấm, nhưng không ai báo kết cục thay, không ghi kết quả vào thẻ của người khác, không mở màn.
 */
test('signing out while it runs: no outcome is reported, no screen is opened, and the card does not claim a result it does not know', async () => {
  const { user, card, router, sent, calls, release, confirm } = await askForCard({ type: 'APPROVE_ROUTE', hold: true })
  await user.click(card().getByRole('button', confirm()))
  await waitFor(() => expect(sent).toStrictEqual([ACTIONS.APPROVE_ROUTE]), ANSWER)

  signInAs(null)
  release()
  await quiet()

  expect(sent).toStrictEqual([ACTIONS.APPROVE_ROUTE])
  expect(outcomes(calls)).toStrictEqual([])
  expect(pathOf(router)).toBe('/chuyen')
  expect(entry().run.status).toBe('done')
  expect(entry().run.results).toStrictEqual({})
})

test('another person signing in while it runs: nothing is reported for the person who left, and the new conversation is empty', async () => {
  const { user, card, sent, calls, release, confirm } = await askForCard({ type: 'APPROVE_PLAN', hold: true })
  await user.click(card().getByRole('button', confirm()))
  await waitFor(() => expect(sent).toStrictEqual([ACTIONS.APPROVE_PLAN]), ANSWER)

  signInAs(person('US-0003', 'dispatcher'))
  expect(assistantSession.get().entries).toStrictEqual([])
  release()
  await quiet()

  expect(outcomes(calls)).toStrictEqual([])
  expect(assistantSession.get().entries).toStrictEqual([])
})

test('"Bắt đầu lại" while it runs: the late result is dropped, nothing is reported and nothing breaks', async () => {
  const { user, card, router, sent, calls, release, confirm } = await askForCard({ type: 'OPTIMIZE_ROUTE', hold: true })
  await user.click(card().getByRole('button', confirm()))
  await waitFor(() => expect(sent).toStrictEqual([ACTIONS.OPTIMIZE_ROUTE]), ANSWER)

  await user.click(screen.getByRole('button', { name: 'Bắt đầu lại' }))
  expect(assistantSession.get().entries).toStrictEqual([])
  release()
  await quiet()

  expect(sent).toStrictEqual([ACTIONS.OPTIMIZE_ROUTE])
  expect(outcomes(calls)).toStrictEqual([])
  expect(assistantSession.get().entries).toStrictEqual([])
  expect(pathOf(router)).toBe('/chuyen')
})

test('a server that sends no card id: the card still runs, and nothing is reported', async () => {
  const { user, card, calls, confirm } = await askForCard({ type: 'APPROVE_ROUTE', noCardId: true })

  await user.click(card().getByRole('button', confirm()))

  expect(await card().findByText(DONE.APPROVE_ROUTE, {}, ANSWER)).toBeInTheDocument()
  await quiet()
  expect(outcomes(calls)).toStrictEqual([])
})

test('only one card runs at a time: a second press on the same entry after it was started is ignored', async () => {
  const { user, card, sent, release, confirm } = await askForCard({ type: 'APPROVE_CLAIM', hold: true })
  await user.click(card().getByRole('button', confirm()))
  await waitFor(() => expect(sent).toStrictEqual([ACTIONS.APPROVE_CLAIM]), ANSWER)

  expect(assistantSession.startProposal(entry().id)).toBe(false)
  release()
  await card().findByText(DONE.APPROVE_CLAIM, {}, ANSWER)

  expect(sent).toStrictEqual([ACTIONS.APPROVE_CLAIM])
})

/**
 * Thẻ không phải thẻ chạy được thì câu trả lời chỉ là chữ: thiếu mã số mà loại đó cần, loại lạ.
 */
test.each([
  ['an APPROVE_ROUTE without the route plan id', { type: 'APPROVE_ROUTE', target: null }],
  ['an APPROVE_PLAN with the id of another thing', { type: 'APPROVE_PLAN', target: { routePlanId: 91 } }],
  ['an APPROVE_CLAIM with a malformed claim id', { type: 'APPROVE_CLAIM', target: { claimId: 'x' } }],
  ['a card of an unknown type', { type: 'CANCEL_TRIP' }],
])('%s is not drawn: the answer stays plain text', async (_name, card) => {
  await askForCard({ card })

  expect(screen.queryByRole('group', { name: /Tối ưu|Duyệt|chuyến TRIP/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Xác nhận/ })).not.toBeInTheDocument()
  expect(entry().proposal).toBeNull()
})

test('the app tells the server it can draw these cards', async () => {
  const { calls } = await askForCard()

  expect(calls.find((call) => call.path === '/api/assistant/messages')?.body).toMatchObject({ supports: ['open_page', 'proposal', 'proposal_v2'] })
})

/**
 * Chữ của máy chủ trong thẻ có giới hạn 200 ký tự: dài hơn thì cắt và có "…", không vỡ bố cục (tiêu đề và dòng kết quả ngắt chữ dài); HTML chỉ là chữ, không bao giờ thành phần tử.
 */
test('a text detail of 5000 characters is cut to 200 with "…", and the rest of the card is still there', async () => {
  const { card, confirm } = await askForCard({ type: 'APPROVE_ROUTE', card: { details: [{ code: 'VEHICLE', value: 'x'.repeat(5000) }, { code: 'OPTION', value: 'B' }] } })

  const rows = Object.fromEntries(card().getAllByRole('term').map((term) => [term.textContent, term.nextElementSibling?.textContent]))
  expect(rows['Xe']).toBe(`${'x'.repeat(199)}…`)
  // `break-words` một mình không co phần tử flex dưới độ rộng của chữ liền dài; cần `min-w-0` (đo được 1407 px trong thẻ 340 px)
  expect(card().getByText(`${'x'.repeat(199)}…`)).toHaveClass('min-w-0', 'break-words')
  expect(rows['Phương án']).toBe('B')
  expect(card().getByRole('button', confirm())).toBeEnabled()
})

test('a trip code and a trip name of 5000 characters are cut to 200 and wrap; the card still opens the trip by its whole code', async () => {
  const long = 'T'.repeat(5000)
  const { user, router, sent, confirm } = await askForCard({ type: 'APPROVE_ROUTE', card: { tripCode: long, tripName: 'N'.repeat(5000) } })
  const group = within(screen.getByRole('log')).getByRole('group')
  const title = within(group).getByText(/^Duyệt tuyến cho chuyến T+…$/)

  expect(Array.from(title.textContent ?? '')).toHaveLength(200)
  expect(title).toHaveClass('break-words')
  const name = within(group).getByText(/^N+…$/)
  expect(Array.from(name.textContent ?? '')).toHaveLength(200)
  expect(name).toHaveClass('min-w-0', 'break-words')

  await user.click(within(group).getByRole('button', confirm()))

  const done = await within(group).findByText(/^Đã duyệt tuyến cho chuyến T+….$/, {}, ANSWER)
  expect(done).toHaveClass('break-words')
  expect(Array.from(done.textContent ?? '').length).toBeLessThan(260)
  expect(sent).toStrictEqual([ACTIONS.APPROVE_ROUTE])
  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${long}`), ANSWER)
})

test('HTML in a detail or in the trip name is shown as text, never as elements', async () => {
  const html = '<img src="x" onerror="alert(1)"><b>đậm</b>'
  await askForCard({ type: 'APPROVE_ROUTE', card: { tripName: html, details: [{ code: 'DRIVER', value: html }] } })
  const group = within(screen.getByRole('log')).getByRole('group')

  expect(within(group).getAllByText(html)).toHaveLength(2)
  expect(document.querySelector('img[src="x"]')).toBeNull()
  expect(group.querySelector('b')).toBeNull()
})
