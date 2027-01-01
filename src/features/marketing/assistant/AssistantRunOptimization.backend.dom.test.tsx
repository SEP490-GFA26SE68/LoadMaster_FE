import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSyncExternalStore } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { optimizationActionStorageKey, restoreOptimizationAction, saveOptimizationAction, type OptimizationActionScope } from '@/features/optimization/initial-optimization-action'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeReply, type FakeRoutes } from '@/test/fake-backend'
import type { Role } from '@/types/user'
import { AppAssistant } from './AppAssistant'
import { assistantSession } from './assistant-session'
import { AssistantSignedIn } from './AssistantSignedIn'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['assistant']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'assistant',
}))

/** Nhịp đọc job và giới hạn theo dõi rút từ 2 giây / 5 phút xuống vài mili giây: mọi ca chạy thật, không cần đồng hồ giả. */
vi.mock('./cards/run-timing', () => ({ POLL_MS: 5, POLL_LIMIT_MS: 1500 }))

type MockUser = { id: string; fullName: string; email: string; role: Role; status: 'active'; companyId: string; subscriptionExpired?: boolean }

const auth = vi.hoisted(() => ({ user: null as MockUser | null, signOut: () => {}, refreshUser: () => {} }))

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => auth,
  useAuthSafe: () => auth,
}))

/**
 * Thẻ **chạy tối ưu 3D** của Lumo và chuỗi bước (Task F4). Bấm "Chạy tối ưu" là đúng một lần tạo lần chạy (`Idempotency-Key` lưu vào `sessionStorage` trước lời gọi, cùng chỗ với màn Thiết lập tối ưu), rồi
 * đọc job tới trạng thái cuối. Xong mà thẻ còn bước tiếp và máy chủ đã nhận lời báo `DONE` thì Lumo tự gửi một lượt "Tiếp tục các bước còn lại". Mốc của test là máy chủ giả: lượt tin đầu trả thẻ, các lượt sau trả chữ.
 */
const ANSWER = { timeout: 4000 }
const PANEL = { timeout: 10_000 }
const TRIP = 'TRIP-2026-1101'
const JOB = '41858661-1c23-372e-9329-e09660e2648b'
const MESSAGES = '/api/assistant/messages'
const CREATE = '/api/trips/14/optimize-loading'
const JOB_PATH = `/api/trips/optimization-jobs/${JOB}`
const outcomePath = (card: string) => `/api/assistant/conversations/c-1/cards/${card}/outcome`
const SCOPE: OptimizationActionScope = { userId: 'US-0002', companyId: 'CO-7', tripId: '14' }
const SEEDED_KEY = 'b7f1a6c0-5c0e-4c2d-9a55-1d3e7f0a2b11'
const TITLE = `Tối ưu xếp hàng cho chuyến ${TRIP}`
const FIRST_REPLY = 'Mình đã soạn thẻ, bạn kiểm rồi bấm Xác nhận nhé.'
const NEXT_REPLY = 'Mình tiếp tục với bước kế tiếp.'
const CONTINUE = 'Tiếp tục các bước còn lại'
const DONE = `Đã tối ưu xếp hàng cho chuyến ${TRIP}.`
const UNKNOWN = 'Mất kết nối hoặc máy chủ phản hồi quá lâu, nên app chưa biết lệnh đã được thực hiện hay chưa. Kiểm tra chuyến trước khi bấm lại.'
const LONG = 'Lần tối ưu vẫn đang chạy, hoặc app chưa đọc được trạng thái của nó. Xem tiến độ ở màn Thiết lập tối ưu; thẻ này không chạy lại.'
const PENDING = 'Chuyến này có một lần tối ưu chưa rõ kết quả, nên thẻ không tạo lần mới. Mở màn Thiết lập tối ưu để xem tiếp.'
const BUSY = 'Một thẻ tối ưu khác của chuyến này đang chạy. Chờ nó xong rồi bấm lại.'
const ATTACHED = 'Chuyến này đang có một lần tối ưu chưa xong. Thẻ theo dõi lần đó, không tạo lần mới và không tính thêm credit.'
const SETUP = `/chuyen/${TRIP}/toi-uu`

window.matchMedia ??= (query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
})

/** Đổi người đăng nhập giữa chừng: `auth` là đối tượng giả, nên cần báo cho cây vẽ lại (như `AssistantActionCard.backend.dom.test.tsx`). */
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

const person = (id: string, role: Role = 'dispatcher'): MockUser => ({ id, fullName: 'Nguyễn Văn An', email: `${id.toLowerCase()}@longbinh.vn`, role, status: 'active', companyId: 'CO-7' })

beforeEach(() => {
  auth.user = null
})

afterEach(() => {
  cleanup()
  assistantSession.reset()
  sessionStorage.clear()
  window.history.replaceState(null, '', '/')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const runCard = (patch: Record<string, unknown> = {}) => ({
  id: 'k-1', type: 'RUN_OPTIMIZATION', tripId: 14, tripCode: TRIP, tripName: '', backToDraft: false, creditCost: 2, creditBalance: 8, nextSteps: [], target: null, warning: null,
  details: [{ code: 'STOPS', value: '5' }], ...patch,
})

type Options = {
  role?: Role
  at?: string
  /** Khoá ghi đè lên thẻ chạy tối ưu máy chủ soạn. */
  card?: Record<string, unknown>
  /** Các thẻ máy chủ trả ở lượt tin thứ 1, 2, 3… (lượt không có trong danh sách trả chữ thường). Mặc định: một thẻ chạy tối ưu. */
  proposals?: readonly unknown[]
  /** Trạng thái của các lần đọc job kế tiếp; hết thì lặp lại cái cuối. */
  jobs?: readonly string[]
  /** Job báo `RUNNING` mãi (không dùng hết `jobs`) cho tới khi test gọi `finishJob()`: để test đóng khung, đổi người hay bấm thẻ khác đúng lúc đang chạy. */
  holdJob?: boolean
  /** Phản hồi của lời gọi tạo lần chạy (hay hàm trả phản hồi theo từng lần gọi). */
  create?: FakeRoutes[string]
  /** Giữ lời gọi đưa yêu cầu vào chuyến (thẻ đưa yêu cầu) tới `releaseAssign()`. */
  holdAssign?: boolean
  /** Lời gọi tạo lần chạy mất mạng (`fetch` ném `TypeError`); lời gọi vẫn được tính là đã đi. */
  offline?: boolean
  /** Phản hồi của lời báo kết cục. */
  outcome?: FakeReply
  /** Giữ lời báo kết cục tới `releaseOutcome()`. */
  holdOutcome?: boolean
  /** Hành động có sẵn trong `sessionStorage` (màn Thiết lập tối ưu hay thẻ trước đã tạo). */
  seeded?: { jobId?: string }
  /** Giữ **lần đọc job đầu** (của hành động có sẵn) tới `releaseRead()`: để test đổi trang đúng lúc thẻ đang chờ lần đọc đó. */
  holdRead?: boolean
  /** Các lời gọi khác của máy chủ giả. */
  routes?: Record<string, FakeReply>
}

async function ask({ role = 'dispatcher', at = '/chuyen', card = {}, proposals, jobs = ['COMPLETED'], holdJob = false, create, holdAssign = false, offline = false, outcome, holdOutcome = false, seeded, holdRead = false, routes = {} }: Options = {}) {
  const cards = proposals ?? [runCard(card)]
  let messages = 0
  let reads = 0
  let jobHeld = holdJob
  const { calls } = stubBackend({
    [`POST ${MESSAGES}`]: () => {
      messages += 1
      const proposal = cards[messages - 1] ?? null
      return { body: envelope({ conversationId: 'c-1', reply: messages === 1 ? FIRST_REPLY : proposal === null ? NEXT_REPLY : FIRST_REPLY, uiActions: [], links: [], handoff: { offered: false, ticketCode: null }, proposal }) }
    },
    [`POST ${CREATE}`]: create ?? { body: envelope({ job_id: JOB, dispatch_status: 'ACCEPTED' }) },
    [`GET ${JOB_PATH}`]: () => {
      if (jobHeld) return { body: envelope({ jobId: JOB, status: 'RUNNING' }) }
      const status = jobs[Math.min(reads, jobs.length - 1)]
      reads += 1
      return { body: envelope({ jobId: JOB, status }) }
    },
    [`GET ${JOB_PATH}/plans`]: { body: envelope([{ id: 1 }]) },
    [`POST ${outcomePath('k-1')}`]: outcome ?? { body: envelope(null) },
    [`POST ${outcomePath('k-2')}`]: outcome ?? { body: envelope(null) },
    ...routes,
  })
  /** Lời gọi tạo lần chạy: khoá gửi đi và hành động đã có trong `sessionStorage` đúng lúc lời gọi tới máy chủ. */
  const created: { key: string | null; stored: string | null }[] = []
  let releaseOutcome = () => {}
  const held = new Promise<void>((resolve) => { releaseOutcome = resolve })
  let releaseAssign = () => {}
  const heldAssign = new Promise<void>((resolve) => { releaseAssign = resolve })
  let releaseRead = () => {}
  const heldRead = new Promise<void>((resolve) => { releaseRead = resolve })
  let firstRead = true
  let readWaiting = false
  const respond = globalThis.fetch
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    const { pathname } = new URL(String(args[0]))
    if (pathname === CREATE) {
      created.push({ key: new Headers(args[1]?.headers).get('Idempotency-Key'), stored: sessionStorage.getItem(optimizationActionStorageKey(SCOPE)) })
      if (offline) throw new TypeError('Failed to fetch')
    }
    if (holdRead && pathname === JOB_PATH && firstRead) {
      firstRead = false
      readWaiting = true
      await heldRead
    }
    if (holdOutcome && pathname.endsWith('/outcome')) await held
    if (holdAssign && pathname.startsWith('/api/trips/14/delivery-requirements/')) await heldAssign
    return respond(...args)
  })
  auth.user = person('US-0002', role)
  if (seeded !== undefined) saveOptimizationAction(SCOPE, { key: SEEDED_KEY, request: { tripId: '14' }, ...(seeded.jobId === undefined ? {} : { jobId: seeded.jobId }) })
  const router = createMemoryRouter([{ path: '*', element: <Shell /> }], { initialEntries: [at] })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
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
  await screen.findByRole('dialog', { name: 'Lumo' }, PANEL)
  const say = async (text: string) => {
    await user.type(screen.getByRole('textbox', { name: 'Câu hỏi của bạn' }), `${text}{Enter}`)
  }
  await say(`Chạy tối ưu xếp hàng cho chuyến ${TRIP}`)
  await screen.findByText(FIRST_REPLY, {}, ANSWER)
  return {
    user, router, calls, created, client, say,
    releaseOutcome: () => releaseOutcome(),
    releaseAssign: () => releaseAssign(),
    releaseRead: () => releaseRead(),
    /** La lần đọc đã bị giữ lại (thẻ đang chờ nó). */
    readWaiting: () => readWaiting,
    finishJob: () => { jobHeld = false },
    jobReads: () => calls.filter((call) => call.method === 'GET' && call.path === JOB_PATH).length,
    messages: () => calls.filter((call) => call.path === MESSAGES),
    /** Thẻ chạy tối ưu thứ `index` trong khung chat (đọc lại mỗi lần: khung đóng rồi mở thì dựng lại). */
    card: (index = 0) => within(screen.getAllByRole('group', { name: TITLE })[index]!),
  }
}

const quiet = () => act(() => new Promise((resolve) => setTimeout(resolve, 60)))
const where = (router: ReturnType<typeof createMemoryRouter>) => router.state.location.pathname + router.state.location.search
const outcomes = (calls: readonly { path: string; body: unknown }[]) => calls.filter((call) => call.path.endsWith('/outcome')).map(({ path, body }) => ({ path, body }))
const entry = () => {
  const found = assistantSession.get().entries.find((candidate) => candidate.kind === 'ai')
  if (found?.kind !== 'ai') throw new Error('ai entry expected')
  return found
}
const press = (name = 'Chạy tối ưu · 2 credit') => ({ name })

test('the button says the credit of the run and a line under the card says the balance', async () => {
  const { card } = await ask()

  expect(card().getByRole('button', press())).toBeEnabled()
  expect(card().getByText('Số dư: 8 credit')).toBeInTheDocument()
  expect(card().getByRole('button', { name: 'Bỏ qua' })).toBeEnabled()
})

test('without a credit cost the button is only "Chạy tối ưu", and without a balance there is no balance line', async () => {
  const { card } = await ask({ card: { creditCost: null, creditBalance: null } })

  expect(card().getByRole('button', press('Chạy tối ưu'))).toBeEnabled()
  expect(card().queryByText(/Số dư/)).not.toBeInTheDocument()
})

test('a person without the permission of the setup screen gets no button, and nothing is sent', async () => {
  const { card, created, calls } = await ask({ role: 'warehouse' })

  expect(card().queryByRole('button', press())).not.toBeInTheDocument()
  expect(card().getByText('Tài khoản của bạn không có quyền thực hiện việc này, nên thẻ chỉ để xem.')).toBeInTheDocument()
  await quiet()
  expect(created).toStrictEqual([])
  expect(calls.map((call) => call.path)).toStrictEqual([MESSAGES])
})

test('one press is one create call with one Idempotency-Key, saved in sessionStorage before the call and kept with the job id', async () => {
  const { user, card, created, calls, router } = await ask({ jobs: ['RUNNING', 'COMPLETED'] })
  expect(created).toStrictEqual([])

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(DONE, {}, ANSWER)).toBeInTheDocument()
  expect(created).toHaveLength(1)
  const { key, stored } = created[0]!
  expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  // Đúng lúc lời gọi tới máy chủ, hành động đã nằm trong sessionStorage với chính khoá đó — chưa có mã job
  expect(JSON.parse(stored ?? 'null')).toStrictEqual({ key, request: { tripId: '14' } })
  // Sau đó có mã job, cùng chỗ lưu và cùng khoá như màn Thiết lập tối ưu
  expect(restoreOptimizationAction(SCOPE)).toMatchObject({ key, jobId: JOB, dispatchStatus: 'ACCEPTED' })
  expect(calls.filter((call) => call.method === 'POST' && call.path === CREATE)).toHaveLength(1)
  await quiet()
  expect(created).toHaveLength(1)
  // Không còn bước tiếp: Lumo mở màn So sánh của lần chạy, như màn Thiết lập tối ưu
  await waitFor(() => expect(where(router)).toBe(`/chuyen/${TRIP}/so-sanh?lan-chay=${JOB}`), ANSWER)
})

test('while the job runs the card says its status and offers "Xem tiến độ", and only one call goes out however many times the card is drawn', async () => {
  const { user, card, created, jobReads } = await ask({ jobs: ['QUEUED', 'RUNNING'] })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText('Đang tính toán', {}, ANSWER)).toBeInTheDocument()
  expect(card().getByRole('status')).toHaveTextContent('Đang tối ưu xếp hàng…')
  expect(card().queryByRole('button', press())).not.toBeInTheDocument()
  expect(card().getByRole('link', { name: 'Xem tiến độ' })).toHaveAttribute('href', SETUP)
  expect(jobReads()).toBeGreaterThan(0)
  expect(created).toHaveLength(1)
})

test('a finished job reports DONE with one thing done, for this card of this conversation', async () => {
  const { user, card, calls } = await ask({ jobs: ['COMPLETED'] })

  await user.click(card().getByRole('button', press()))

  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)).toStrictEqual([{ path: outcomePath('k-1'), body: { status: 'DONE', okCount: 1, failures: [] } }])
})

test('a partial result is a result: DONE, with a line that says it was partial', async () => {
  const { user, card, calls } = await ask({ jobs: ['PARTIAL'] })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(DONE, {}, ANSWER)).toBeInTheDocument()
  expect(card().getByText('Xếp được một phần')).toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toStrictEqual([{ path: outcomePath('k-1'), body: { status: 'DONE', okCount: 1, failures: [] } }]), ANSWER)
})

test.each(['NO_SOLUTION', 'FAILED', 'TIMEOUT', 'CANCELLED'])('a job that ends %s reports FAILED with that status as the code, says why in the words of the app, and does not open anything', async (status) => {
  const { user, card, calls, router } = await ask({ jobs: ['RUNNING', status] })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(/^Chưa thực hiện được:/, {}, ANSWER)).toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)).toStrictEqual([{ path: outcomePath('k-1'), body: { status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: status }] } }])
  expect(card().getByRole('link', { name: 'Xem tiến độ' })).toHaveAttribute('href', SETUP)
  expect(where(router)).toBe('/chuyen')
})

test.each([
  ['STOP_ORDER_CHANGED', /Đã dừng vì thứ tự điểm giao vừa đổi\. Lần chạy này không trừ credit\./],
  ['TRIP_INPUT_CHANGED', /Đã dừng vì hàng hoặc xe của chuyến vừa đổi\. Lần chạy này không trừ credit\./],
])('a job stopped because its input changed says that reason, not a bare failure: %s', async (failureCode, reason) => {
  const { user, card } = await ask({ routes: { [`GET ${JOB_PATH}`]: { body: envelope({ jobId: JOB, status: 'FAILED', failureCode }) } } })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(reason, {}, ANSWER)).toBeInTheDocument()
})

test('a create call the API rejects (not enough credit) reports FAILED with its code and says it in the words of the app, with no job read', async () => {
  const { user, card, calls, jobReads } = await ask({ create: { status: 402, body: { success: false, code: 'INSUFFICIENT_CREDITS', message: 'NullPointerException at CreditService.java:12' } } })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(/^Chưa thực hiện được: Không đủ credit/, {}, ANSWER)).toBeInTheDocument()
  expect(screen.queryByText(/NullPointerException/)).not.toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)).toStrictEqual([{ path: outcomePath('k-1'), body: { status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'INSUFFICIENT_CREDITS' }] } }])
  expect(jobReads()).toBe(0)
})

/**
 * Phong bì 402 **thật**: `GlobalExceptionHandler` dựng `{ success: false, message }` không có `code`, nên api-client đổi mã theo mã HTTP (`PAYMENT_REQUIRED`).
 */
test('the real 402 (no code in the envelope) says "not enough credit" in the words of the app and reports PAYMENT_REQUIRED, with no job read', async () => {
  const { user, card, calls, jobReads } = await ask({ create: { status: 402, body: { success: false, message: 'NullPointerException at CreditService.java:12' } } })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(/^Chưa thực hiện được: Không đủ credit/, {}, ANSWER)).toBeInTheDocument()
  expect(screen.queryByText(/NullPointerException/)).not.toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  expect(outcomes(calls)).toStrictEqual([{ path: outcomePath('k-1'), body: { status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: 'PAYMENT_REQUIRED' }] } }])
  expect(jobReads()).toBe(0)
  expect(restoreOptimizationAction(SCOPE)).toBeNull()
})

test('a network error on the create call says the result is unknown, offers only "Xem tiến độ", reports nothing and never retries', async () => {
  const { user, card, created, calls } = await ask({ offline: true })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(UNKNOWN, {}, ANSWER)).toBeInTheDocument()
  expect(card().getByRole('link', { name: 'Xem tiến độ' })).toHaveAttribute('href', SETUP)
  expect(card().queryByRole('link', { name: 'Mở chuyến' })).not.toBeInTheDocument()
  expect(card().queryByRole('button', press())).not.toBeInTheDocument()
  await quiet()
  expect(created).toHaveLength(1)
  expect(outcomes(calls)).toStrictEqual([])
  // Khoá đã lưu: màn Thiết lập tối ưu gửi lại đúng khoá đó, không tạo lần chạy thứ hai
  expect(restoreOptimizationAction(SCOPE)).toMatchObject({ key: created[0]!.key })
})

test('a 503 on the create call is unknown too: not reported, not retried', async () => {
  const { user, card, created, calls } = await ask({ create: { status: 503, body: { success: false, message: 'Service Unavailable' } } })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(UNKNOWN, {}, ANSWER)).toBeInTheDocument()
  await quiet()
  expect(created).toHaveLength(1)
  expect(outcomes(calls)).toStrictEqual([])
})

test('a run that is still going when the time limit comes says "vẫn đang chạy", reports nothing and leaves the link', async () => {
  const { user, card, calls, router } = await ask({ jobs: ['RUNNING'] })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(LONG, {}, ANSWER)).toBeInTheDocument()
  expect(card().getByRole('link', { name: 'Xem tiến độ' })).toHaveAttribute('href', SETUP)
  await quiet()
  expect(outcomes(calls)).toStrictEqual([])
  expect(where(router)).toBe('/chuyen')
})

test('an action of this trip that has no job yet is not run again: the card sends the person to the setup screen and calls nothing', async () => {
  const { user, card, created, calls } = await ask({ seeded: {} })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(PENDING, {}, ANSWER)).toBeInTheDocument()
  expect(card().getByRole('link', { name: 'Xem tiến độ' })).toHaveAttribute('href', SETUP)
  await quiet()
  expect(created).toStrictEqual([])
  expect(calls.filter((call) => call.path !== MESSAGES)).toStrictEqual([])
  expect(outcomes(calls)).toStrictEqual([])
  expect(restoreOptimizationAction(SCOPE)?.key).toBe(SEEDED_KEY)
})

test('an unfinished run of this trip is followed, not repeated: no create call, no new key, the card finishes with that job', async () => {
  const { user, card, created, calls } = await ask({ seeded: { jobId: JOB }, jobs: ['RUNNING', 'COMPLETED'] })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(DONE, {}, ANSWER)).toBeInTheDocument()
  expect(created).toStrictEqual([])
  expect(calls.some((call) => call.method === 'POST' && call.path === CREATE)).toBe(false)
  expect(restoreOptimizationAction(SCOPE)?.key).toBe(SEEDED_KEY)
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
})

test('while the following of an unfinished run shows, the card says it follows that run and adds no credit', async () => {
  const { user, card } = await ask({ seeded: { jobId: JOB }, jobs: ['RUNNING'] })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(ATTACHED, {}, ANSWER)).toBeInTheDocument()
})

test('closing the panel while the job runs neither stops it nor loses the result', async () => {
  const { user, card, calls, router, finishJob } = await ask({ holdJob: true, jobs: ['COMPLETED'] })
  await user.click(card().getByRole('button', press()))
  await card().findByText('Đang tính toán', {}, ANSWER)

  await user.click(screen.getByRole('button', { name: 'Đóng trợ lý' }))
  expect(screen.queryByRole('dialog', { name: 'Lumo' })).not.toBeInTheDocument()
  finishJob()
  await waitFor(() => expect(entry().run.status).toBe('done'), ANSWER)

  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  await screen.findByRole('dialog', { name: 'Lumo' }, PANEL)
  expect(card().getByText(DONE)).toBeInTheDocument()
  expect(outcomes(calls)).toStrictEqual([{ path: outcomePath('k-1'), body: { status: 'DONE', okCount: 1, failures: [] } }])
  expect(calls.filter((call) => call.method === 'POST' && call.path === CREATE)).toHaveLength(1)
  // Khung đã đóng lúc xong nên Lumo không tự mở màn
  expect(where(router)).toBe('/chuyen')
})

test('signing out or switching person while the job runs stops the reading and reports nothing', async () => {
  const { user, card, calls, jobReads } = await ask({ jobs: ['RUNNING'] })
  await user.click(card().getByRole('button', press()))
  await card().findByText('Đang tính toán', {}, ANSWER)

  signInAs(person('US-0009'))
  await quiet()
  const reads = jobReads()
  await quiet()

  expect(jobReads()).toBe(reads)
  expect(outcomes(calls)).toStrictEqual([])
})

test('"Bắt đầu lại" while the job runs stops the reading and reports nothing', async () => {
  const { user, calls, card, jobReads } = await ask({ jobs: ['RUNNING'] })
  await user.click(card().getByRole('button', press()))
  await card().findByText('Đang tính toán', {}, ANSWER)

  await user.click(screen.getByRole('button', { name: 'Bắt đầu lại' }))
  await quiet()
  const reads = jobReads()
  await quiet()

  expect(jobReads()).toBe(reads)
  expect(outcomes(calls)).toStrictEqual([])
})

test('while a card of a trip runs, another card of the same trip cannot be confirmed: it says so, calls nothing, and can run when the first is over', async () => {
  const { user, card, created, say, finishJob } = await ask({ proposals: [runCard(), runCard({ id: 'k-2' })], holdJob: true, jobs: ['COMPLETED'] })
  await say('Chạy thêm một lần nữa')
  await waitFor(() => expect(screen.getAllByRole('group', { name: TITLE })).toHaveLength(2), ANSWER)

  await user.click(card(0).getByRole('button', press()))
  await card(0).findByText('Đang tính toán', {}, ANSWER)
  await user.click(card(1).getByRole('button', press()))

  expect(await card(1).findByText(BUSY, {}, ANSWER)).toBeInTheDocument()
  expect(card(1).getByRole('button', press())).toBeEnabled()
  expect(created).toHaveLength(1)

  finishJob()
  await card(0).findByText(DONE, {}, ANSWER)
  expect(created).toHaveLength(1)
})

/**
 * Chuỗi bước: thẻ `DONE` còn bước tiếp **và** máy chủ nhận lời báo thì Lumo gửi đúng một lượt "Tiếp tục các bước còn lại", đánh dấu bằng dòng nhỏ "Lumo tự tiếp tục".
 */
test('a finished card with next steps sends one visible "Tiếp tục các bước còn lại" turn, marked as automatic, after the server took the outcome', async () => {
  const { user, card, calls, messages, router } = await ask({ card: { nextSteps: ['APPROVE_PLAN'] } })
  expect(messages()).toHaveLength(1)

  await user.click(card().getByRole('button', press()))

  await waitFor(() => expect(messages()).toHaveLength(2), ANSWER)
  expect(messages()[1]?.body).toMatchObject({ message: CONTINUE })
  expect(await screen.findByText(CONTINUE, {}, ANSWER)).toBeInTheDocument()
  expect(screen.getByText('Lumo tự tiếp tục')).toBeInTheDocument()
  expect(await screen.findByText(NEXT_REPLY, {}, ANSWER)).toBeInTheDocument()
  // Lượt đi sau lời báo, không trước
  const order = calls.map((call) => call.path)
  expect(order.indexOf(outcomePath('k-1'))).toBeLessThan(order.lastIndexOf(MESSAGES))
  // Người dùng ở lại với thẻ: không tự mở màn nào, thẻ vẫn nêu bước tiếp và có nút Mở chuyến
  await quiet()
  expect(where(router)).toBe('/chuyen')
  expect(card().getByText(DONE)).toBeInTheDocument()
  expect(card().getByText(/^Bước tiếp:/)).toBeInTheDocument()
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toHaveAttribute('href', `/chuyen/${TRIP}`)
  expect(messages()).toHaveLength(2)
})

test('a card without next steps sends no continue turn', async () => {
  const { user, card, messages } = await ask()

  await user.click(card().getByRole('button', press()))
  await card().findByText(DONE, {}, ANSWER)
  await quiet()

  expect(messages()).toHaveLength(1)
  expect(screen.queryByText('Lumo tự tiếp tục')).not.toBeInTheDocument()
})

test('when the server does not take the outcome nothing is sent on, and the card still shows its result', async () => {
  const { user, card, calls, messages } = await ask({ card: { nextSteps: ['APPROVE_PLAN'] }, outcome: { status: 400, body: { success: false, code: 'CARD_ALREADY_REPORTED', message: 'no' } } })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(DONE, {}, ANSWER)).toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  await quiet()
  expect(messages()).toHaveLength(1)
  expect(screen.queryByText('Lumo tự tiếp tục')).not.toBeInTheDocument()
})

test('a failed card with next steps sends nothing on', async () => {
  const { user, card, messages } = await ask({ card: { nextSteps: ['APPROVE_PLAN'] }, jobs: ['FAILED'] })

  await user.click(card().getByRole('button', press()))
  await card().findByText(/^Chưa thực hiện được:/, {}, ANSWER)
  await quiet()

  expect(messages()).toHaveLength(1)
})

test('a run that is still going at the time limit (reports nothing) sends nothing on', async () => {
  const { user, card, messages } = await ask({ card: { nextSteps: ['APPROVE_PLAN'] }, jobs: ['RUNNING'] })

  await user.click(card().getByRole('button', press()))
  await card().findByText(LONG, {}, ANSWER)
  await quiet()

  expect(messages()).toHaveLength(1)
})

test('the person typed something while the outcome was on its way: nothing is sent on their behalf', async () => {
  const { user, card, messages, say, releaseOutcome } = await ask({ card: { nextSteps: ['APPROVE_PLAN'] }, proposals: [runCard({ nextSteps: ['APPROVE_PLAN'] }), null], holdOutcome: true })

  await user.click(card().getByRole('button', press()))
  await card().findByText(DONE, {}, ANSWER)
  await say('Hỏi thêm một câu khác')
  await waitFor(() => expect(messages()).toHaveLength(2), ANSWER)
  await screen.findByText(NEXT_REPLY, {}, ANSWER)

  releaseOutcome()
  await quiet()

  expect(messages()).toHaveLength(2)
  expect(messages()[1]?.body).toMatchObject({ message: 'Hỏi thêm một câu khác' })
  expect(screen.queryByText('Lumo tự tiếp tục')).not.toBeInTheDocument()
})

test('the panel was closed when the card finished: nothing is sent, and the result is there when it is opened again', async () => {
  const { user, card, messages, calls, releaseOutcome } = await ask({ card: { nextSteps: ['APPROVE_PLAN'] }, holdOutcome: true })

  await user.click(card().getByRole('button', press()))
  await card().findByText(DONE, {}, ANSWER)
  await user.click(screen.getByRole('button', { name: 'Đóng trợ lý' }))
  releaseOutcome()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  await quiet()

  expect(messages()).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  await screen.findByRole('dialog', { name: 'Lumo' }, PANEL)
  expect(card().getByText(DONE)).toBeInTheDocument()
  expect(screen.queryByText('Lumo tự tiếp tục')).not.toBeInTheDocument()
  expect(messages()).toHaveLength(1)
})

test('"Bắt đầu lại" before the outcome is taken: nothing is sent into the new conversation', async () => {
  const { user, card, messages, releaseOutcome } = await ask({ card: { nextSteps: ['APPROVE_PLAN'] }, holdOutcome: true })

  await user.click(card().getByRole('button', press()))
  await card().findByText(DONE, {}, ANSWER)
  await user.click(screen.getByRole('button', { name: 'Bắt đầu lại' }))
  releaseOutcome()
  await quiet()

  expect(messages()).toHaveLength(1)
  expect(screen.queryByText('Lumo tự tiếp tục')).not.toBeInTheDocument()
})

test('after six turns of its own in a row Lumo stops, and a turn typed by the person starts the count again', async () => {
  const cards = Array.from({ length: 9 }, (_unused, index) => runCard({ id: `k-${index + 1}`, nextSteps: ['APPROVE_PLAN'] }))
  const { user, messages, say } = await ask({
    proposals: cards,
    routes: Object.fromEntries(cards.map(({ id }) => [`POST ${outcomePath(id)}`, { body: envelope(null) }])),
    // Mọi lần chạy đều xong ngay; mỗi thẻ mới là một lần tạo mới của cùng chuyến
    jobs: ['COMPLETED'],
    create: { body: envelope({ job_id: JOB, dispatch_status: 'ACCEPTED' }) },
  })
  const press1 = async (index: number) => {
    await waitFor(() => expect(screen.getAllByRole('group', { name: TITLE })).toHaveLength(index + 1), ANSWER)
    await user.click(within(screen.getAllByRole('group', { name: TITLE })[index]!).getByRole('button', press()))
    await waitFor(() => expect(within(screen.getAllByRole('group', { name: TITLE })[index]!).getByText(DONE)).toBeInTheDocument(), ANSWER)
  }

  // Thẻ 1 do người hỏi; mỗi thẻ xong thì Lumo tự gửi lượt tiếp, máy chủ giả trả thẻ kế: 6 lượt tự gửi thì dừng
  for (let index = 0; index < 7; index += 1) {
    await press1(index)
    if (index < 6) await waitFor(() => expect(messages()).toHaveLength(index + 2), ANSWER)
  }
  await quiet()
  expect(messages()).toHaveLength(7)

  // Người hỏi một câu thì đếm lại từ đầu: thẻ kế xong, Lumo lại tự đi tiếp
  await say('Tôi tự hỏi thêm')
  await waitFor(() => expect(messages()).toHaveLength(8), ANSWER)
  await press1(7)
  await waitFor(() => expect(messages()).toHaveLength(9), ANSWER)
  expect(messages()[8]?.body).toMatchObject({ message: CONTINUE })
}, 60_000)

/** Thẻ đưa yêu cầu vào chuyến cũng nối chuỗi: có bước tiếp thì không tự mở chuyến, và Lumo tự đi tiếp. */
test('the assign card with next steps does not open the trip when done, and Lumo continues', async () => {
  const assign = {
    id: 'k-1', type: 'ASSIGN_REQUIREMENTS', tripId: 14, tripCode: TRIP, backToDraft: false, nextSteps: ['OPTIMIZE_ROUTE'],
    items: [{ requirementId: 31, customerName: 'Công ty An Phát', destination: 'Kho Bình Dương', deadline: null, packages: 2 }],
  }
  const { user, router, messages } = await ask({ proposals: [assign], routes: { 'POST /api/trips/14/delivery-requirements/31': { body: envelope({ id: 31 }) } } })
  const group = () => within(screen.getByRole('group', { name: /^Đưa 1 yêu cầu giao vào chuyến / }))

  await user.click(group().getByRole('button', { name: 'Xác nhận đưa vào chuyến' }))

  await waitFor(() => expect(messages()).toHaveLength(2), ANSWER)
  expect(messages()[1]?.body).toMatchObject({ message: CONTINUE })
  expect(await screen.findByText('Lumo tự tiếp tục', {}, ANSWER)).toBeInTheDocument()
  await quiet()
  expect(where(router)).toBe('/chuyen')
  expect(group().getByRole('link', { name: 'Mở chuyến' })).toHaveAttribute('href', `/chuyen/${TRIP}`)
})

/**
 * Màn Thiết lập tối ưu của chính chuyến này đã dựng: nó chỉ đọc hành động trong `sessionStorage` lúc dựng, nên nút "Chạy tối ưu" của nó vẫn bật sau khi thẻ tạo một lần chạy — bấm cả hai là hai lần tính credit.
 * Vì vậy ở màn đó thẻ không có nút Xác nhận, chỉ một dòng chỉ về nút của màn.
 */
const SETUP_LINE = 'Dùng nút Chạy tối ưu ở màn này.'

test.each([`/chuyen/${TRIP}/toi-uu`, '/chuyen/14/toi-uu', `/chuyen/${TRIP.toLowerCase()}/toi-uu`])('at %s, the setup screen of this trip, the card has no Confirm button, only a line, and sends nothing', async (at) => {
  const { card, created, calls } = await ask({ at })

  expect(card().queryByRole('button', press())).not.toBeInTheDocument()
  expect(card().getByText(SETUP_LINE)).toBeInTheDocument()
  expect(card().getByRole('button', { name: 'Bỏ qua' })).toBeEnabled()
  expect(card().queryByRole('link', { name: 'Xem tiến độ' })).not.toBeInTheDocument()
  await quiet()
  expect(created).toStrictEqual([])
  expect(calls.map((call) => call.path)).toStrictEqual([MESSAGES])
})

test('the setup screen of another trip does not stop the card', async () => {
  const { card } = await ask({ at: '/chuyen/TRIP-2026-9999/toi-uu' })

  expect(card().getByRole('button', press())).toBeEnabled()
  expect(card().queryByText(SETUP_LINE)).not.toBeInTheDocument()
})

test('a press made after the browser has already moved to the setup screen of this trip (the page not redrawn yet) sends nothing and says why', async () => {
  const { user, card, created, calls, router } = await ask()
  expect(card().getByRole('button', press())).toBeEnabled()
  window.history.pushState(null, '', `/chuyen/${TRIP}/toi-uu`)

  await user.click(card().getByRole('button', press()))

  // Trang vẽ lại ngay sau đó (ở trình duyệt thật là một nhịp sau): màn là màn Thiết lập tối ưu, thẻ nói dòng của màn đó
  await act(() => router.navigate(`/chuyen/${TRIP}/toi-uu`))
  expect(await card().findByText(SETUP_LINE, {}, ANSWER)).toBeInTheDocument()
  await quiet()
  expect(created).toStrictEqual([])
  expect(calls.map((call) => call.path)).toStrictEqual([MESSAGES])
  expect(entry().run.status).toBe('open')
})

test('the line about the setup screen goes with the screen: once the person leaves it the card is open again, with its button and no line', async () => {
  const { user, card, created, calls, router } = await ask()
  window.history.pushState(null, '', `/chuyen/${TRIP}/toi-uu`)
  await user.click(card().getByRole('button', press()))
  await act(() => router.navigate(`/chuyen/${TRIP}/toi-uu`))
  expect(await card().findByText(SETUP_LINE, {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByRole('button', press())).not.toBeInTheDocument()

  window.history.replaceState(null, '', '/chuyen')
  await act(() => router.navigate('/chuyen'))

  expect(card().queryByText(SETUP_LINE)).not.toBeInTheDocument()
  expect(card().getByRole('button', press())).toBeEnabled()
  expect(created).toStrictEqual([])
  expect(calls.map((call) => call.path)).toStrictEqual([MESSAGES])
})

/**
 * Chuyến đã có hành động đã xong: thẻ đọc job của nó rồi mới lưu khoá mới. Người dùng sang màn Thiết lập tối ưu của chính chuyến này **trong lúc chờ lần đọc đó** thì thẻ không tạo gì: như một lần bấm bị chặn —
 * không lưu khoá, không gọi, không báo, thẻ vẫn là thẻ mở (nút còn nguyên).
 */
test('a setup screen of this trip that opens while the card reads the finished job of an earlier action stops the press: nothing saved, nothing created, nothing reported, the card is open again', async () => {
  const { user, card, created, calls, releaseRead, readWaiting } = await ask({ seeded: { jobId: JOB }, jobs: ['COMPLETED'], holdRead: true })

  await user.click(card().getByRole('button', press()))
  await waitFor(() => expect(readWaiting()).toBe(true), ANSWER)
  window.history.pushState(null, '', `/chuyen/${TRIP}/toi-uu`)
  releaseRead()

  await waitFor(() => expect(entry().run.status).toBe('open'), ANSWER)
  await quiet()
  expect(created).toStrictEqual([])
  expect(calls.some((call) => call.method === 'POST' && call.path === CREATE)).toBe(false)
  expect(outcomes(calls)).toStrictEqual([])
  expect(restoreOptimizationAction(SCOPE)).toMatchObject({ key: SEEDED_KEY, jobId: JOB })
  expect(entry().run).toStrictEqual({ status: 'open', results: {} })
  expect(card().getByRole('button', press())).toBeEnabled()
  expect(card().queryByText(UNKNOWN)).not.toBeInTheDocument()
})

/**
 * Mọi nhánh "chưa biết kết quả" của lần tạo nói cùng một câu và chỉ để lại nút "Xem tiến độ" — kể cả phản hồi 200 không có mã job (lỗi thường, không phải `ApiError`).
 */
test('a create answer without a job id is unknown too: the unknown text, only the setup-screen link, nothing reported, no retry', async () => {
  const { user, card, calls, created } = await ask({ create: { body: envelope({}) } })

  await user.click(card().getByRole('button', press()))

  expect(await card().findByText(UNKNOWN, {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByText(/Chưa thực hiện được/)).not.toBeInTheDocument()
  expect(card().getByRole('link', { name: 'Xem tiến độ' })).toHaveAttribute('href', SETUP)
  expect(card().queryByRole('link', { name: 'Mở chuyến' })).not.toBeInTheDocument()
  expect(card().queryByRole('button', press())).not.toBeInTheDocument()
  await quiet()
  expect(created).toHaveLength(1)
  expect(outcomes(calls)).toStrictEqual([])
})

test('after "not enough credit" nothing stays reserved: the stored action is gone and the next card of the trip runs instead of saying it is pending', async () => {
  let creates = 0
  const { user, card, created, say } = await ask({
    proposals: [runCard(), runCard({ id: 'k-2' })],
    create: () => {
      creates += 1
      return creates === 1
        ? { status: 402, body: { success: false, code: 'INSUFFICIENT_CREDITS', message: 'no' } }
        : { body: envelope({ job_id: JOB, dispatch_status: 'ACCEPTED' }) }
    },
  })
  await say('Chạy lại lần nữa')
  await waitFor(() => expect(screen.getAllByRole('group', { name: TITLE })).toHaveLength(2), ANSWER)

  await user.click(card(0).getByRole('button', press()))
  expect(await card(0).findByText(/^Chưa thực hiện được: Không đủ credit/, {}, ANSWER)).toBeInTheDocument()
  expect(restoreOptimizationAction(SCOPE)).toBeNull()

  await user.click(card(1).getByRole('button', press()))
  expect(await card(1).findByText(DONE, {}, ANSWER)).toBeInTheDocument()
  expect(card(1).queryByText(PENDING)).not.toBeInTheDocument()
  expect(created).toHaveLength(2)
  expect(created[1]!.key).not.toBe(created[0]!.key)
})

test('after the real 402 (no code in the envelope) nothing stays reserved either: the next card of the trip runs instead of saying it is pending', async () => {
  let creates = 0
  const { user, card, created, say } = await ask({
    proposals: [runCard(), runCard({ id: 'k-2' })],
    create: () => {
      creates += 1
      return creates === 1
        ? { status: 402, body: { success: false, message: 'Not enough credits' } }
        : { body: envelope({ job_id: JOB, dispatch_status: 'ACCEPTED' }) }
    },
  })
  await say('Chạy lại lần nữa')
  await waitFor(() => expect(screen.getAllByRole('group', { name: TITLE })).toHaveLength(2), ANSWER)

  await user.click(card(0).getByRole('button', press()))
  expect(await card(0).findByText(/^Chưa thực hiện được: Không đủ credit/, {}, ANSWER)).toBeInTheDocument()
  expect(restoreOptimizationAction(SCOPE)).toBeNull()

  await user.click(card(1).getByRole('button', press()))
  expect(await card(1).findByText(DONE, {}, ANSWER)).toBeInTheDocument()
  expect(card(1).queryByText(PENDING)).not.toBeInTheDocument()
  expect(created).toHaveLength(2)
  expect(created[1]!.key).not.toBe(created[0]!.key)
})

/**
 * "Người dùng chưa gõ gì" tính từ lúc bấm Xác nhận, không từ lúc thẻ xong: câu gõ giữa chừng (ví dụ "dừng lại") dừng chuỗi.
 */
test('a message typed while the run is going stops the chain', async () => {
  const { user, card, messages, say, finishJob, calls } = await ask({ card: { nextSteps: ['APPROVE_PLAN'] }, proposals: [runCard({ nextSteps: ['APPROVE_PLAN'] }), null], holdJob: true })
  await user.click(card().getByRole('button', press()))
  await card().findByText('Đang tính toán', {}, ANSWER)

  await say('dừng lại')
  await screen.findByText(NEXT_REPLY, {}, ANSWER)
  finishJob()

  expect(await card().findByText(DONE, {}, ANSWER)).toBeInTheDocument()
  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  await quiet()
  expect(messages()).toHaveLength(2)
  expect(messages()[1]?.body).toMatchObject({ message: 'dừng lại' })
  expect(screen.queryByText('Lumo tự tiếp tục')).not.toBeInTheDocument()
})

test('the assign card: a message typed while its requests are going stops the chain too', async () => {
  const assign = {
    id: 'k-1', type: 'ASSIGN_REQUIREMENTS', tripId: 14, tripCode: TRIP, backToDraft: false, nextSteps: ['OPTIMIZE_ROUTE'],
    items: [{ requirementId: 31, customerName: 'Công ty An Phát', destination: 'Kho Bình Dương', deadline: null, packages: 2 }],
  }
  const { user, messages, say, releaseAssign, calls } = await ask({ proposals: [assign, null], holdAssign: true, routes: { 'POST /api/trips/14/delivery-requirements/31': { body: envelope({ id: 31 }) } } })
  const group = () => within(screen.getByRole('group', { name: /^Đưa 1 yêu cầu giao vào chuyến / }))
  await user.click(group().getByRole('button', { name: 'Xác nhận đưa vào chuyến' }))

  await say('dừng lại')
  await screen.findByText(NEXT_REPLY, {}, ANSWER)
  releaseAssign()

  await waitFor(() => expect(outcomes(calls)).toHaveLength(1), ANSWER)
  await quiet()
  expect(messages()).toHaveLength(2)
  expect(screen.queryByText('Lumo tự tiếp tục')).not.toBeInTheDocument()
})
