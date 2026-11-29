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
 * Thẻ đề xuất "đưa N yêu cầu giao vào chuyến". Máy chủ chỉ soạn thẻ; **không gì được ghi cho tới khi người dùng bấm Xác nhận**. Bấm thì màn
 * gọi API sẵn có của màn chuyến (`POST /api/trips/{chuyến}/delivery-requirements/{yêu cầu}`) bằng quyền của chính người đó, **từng yêu cầu một,
 * lần lượt** (lời gọi sau chỉ đi khi lời gọi trước xong), mỗi yêu cầu **đúng một lần**. Backend giả giữ từng lời gọi tới `release(id)` để test
 * kiểm thứ tự và số lần.
 */
const ANSWER = { timeout: 4000 }
/** Khung chat là chunk lười: lần mở đầu tiên của tệp phải tải và biên dịch cả cây của nó, lâu hơn một câu trả lời khi máy đang bận. */
const PANEL = { timeout: 10_000 }
const TRIP = 'TRIP-2026-1101'
const ASSIGN = '/api/trips/14/delivery-requirements/'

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

/** Như `Providers`: một thành phần đứng ngoài cây route, trong `AuthProvider`, báo cho phiên trợ lý biết ai đang đăng nhập (`AssistantSignedIn`). */
function SignedIn() {
  useAuthVersion()
  return <AssistantSignedIn />
}
/** Màn có khung ứng dụng: nút "Trợ lý AI" trên thanh điều hướng. */
function Shell() {
  useAuthVersion()
  return <AppAssistant />
}
/** Màn toàn màn hình (kho, tài xế, Planner): không có nút trợ lý cho tới khi chunk của nó tải xong — ở đây là không bao giờ. */
function FullScreen() {
  return <p>Màn toàn màn hình</p>
}
/** Trang công khai mà người đang đăng nhập vẫn mở được: không có nút trợ lý của ứng dụng. */
function PublicPage() {
  return <p>Trang công khai</p>
}

const person = (id: string, role: Role, email = `${id.toLowerCase()}@longbinh.vn`): MockUser => ({ id, fullName: 'Nguyễn Văn An', email, role, status: 'active' })

const LINES = [
  { requirementId: 31, customerName: 'Công ty An Phát', destination: 'Kho Bình Dương', deadline: '2026-11-28T15:00:00', packages: 2 },
  { requirementId: 32, customerName: 'Siêu thị Bách Hóa', destination: 'Quận 7, TP.HCM', deadline: null, packages: 5 },
  { requirementId: 33, customerName: 'Nhà sách Phương Nam', destination: 'Thủ Đức', deadline: '2026-11-29T09:30:00', packages: 1 },
]

const CONFIRM = { name: 'Xác nhận đưa vào chuyến' }
const CONFLICT = 'Dữ liệu bị trùng hoặc đã thay đổi trên máy chủ. Tải lại rồi thử lại.'

let media: MatchMediaControl | undefined

beforeEach(() => {
  auth.user = null
})

afterEach(() => {
  cleanup()
  assistantSession.reset()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  media?.restore()
  media = undefined
})

type Options = {
  role?: Role
  at?: string
  /** Số yêu cầu trên thẻ (tối đa 3). */
  lines?: number
  backToDraft?: boolean
  /** Giữ mọi lời gọi gửi yêu cầu vào chuyến tới `release(mã yêu cầu)`. */
  hold?: boolean
  /** Mã yêu cầu bị máy chủ từ chối và mã HTTP của lời từ chối (409: người khác đưa vào chuyến trước). */
  refused?: Readonly<Record<string, number>>
  /** Máy chủ trả `proposal` này thay cho thẻ thường (thử thẻ lỗi). */
  proposal?: unknown
}

type Deferred = { promise: Promise<void>; resolve: () => void }

async function askForCard({ role = 'dispatcher', at = '/chuyen', lines = 2, backToDraft = false, hold = false, refused = {}, proposal }: Options = {}) {
  const proposalDto = proposal !== undefined ? proposal : { type: 'ASSIGN_REQUIREMENTS', tripId: 14, tripCode: TRIP, backToDraft, items: LINES.slice(0, lines) }
  const routes = Object.fromEntries(
    LINES.map(({ requirementId }) => [
      `POST ${ASSIGN}${requirementId}`,
      refused[requirementId] === undefined
        ? { body: envelope({ id: requirementId }) }
        : { status: refused[requirementId], body: { success: false, message: 'NullPointerException at TripService.java:88' } },
    ]),
  )
  const { calls } = stubBackend({
    'POST /api/assistant/messages': {
      body: envelope({
        conversationId: 'c-1', reply: 'Mình đã soạn thẻ, bạn kiểm rồi bấm Xác nhận nhé.', uiActions: [], links: [], handoff: { offered: false, ticketCode: null }, proposal: proposalDto,
      }),
    },
    ...routes,
  })
  // Thứ tự các lời gọi gửi yêu cầu vào chuyến theo lúc chúng tới máy chủ giả (mã yêu cầu); giữ tới `release` nếu cần
  const sent: string[] = []
  const gates = new Map<string, Deferred>()
  const gate = (id: string): Deferred => {
    let entry = gates.get(id)
    if (entry === undefined) {
      let resolve = () => {}
      const promise = new Promise<void>((done) => { resolve = done })
      entry = { promise, resolve }
      gates.set(id, entry)
    }
    return entry
  }
  const respond = globalThis.fetch
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    const { pathname } = new URL(String(args[0]))
    if (pathname.startsWith(ASSIGN)) {
      const id = pathname.slice(ASSIGN.length)
      sent.push(id)
      if (hold) await gate(id).promise
    }
    return respond(...args)
  })
  auth.user = person('US-0002', role)
  const router = createMemoryRouter(
    [{ path: '/kho', element: <FullScreen /> }, { path: '/gioi-thieu', element: <PublicPage /> }, { path: '*', element: <Shell /> }],
    { initialEntries: [at] },
  )
  // Hai truy vấn có sẵn trong cache (không ai đang xem): mỗi yêu cầu vào chuyến làm chúng hết hạn, như màn chuyến và danh sách yêu cầu giao
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(['requirements', 'list'], [])
  client.setQueryData(['trips', '14', 'backend-header'], {})
  const view = render(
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
  await user.type(within(dialog).getByRole('textbox', { name: 'Câu hỏi của bạn' }), `Đưa các yêu cầu đang chờ vào chuyến ${TRIP}{Enter}`)
  await within(dialog).findByText('Mình đã soạn thẻ, bạn kiểm rồi bấm Xác nhận nhé.', {}, ANSWER)
  return {
    user, router, view, calls, sent, client,
    release: (...ids: string[]) => ids.forEach((id) => gate(id).resolve()),
    /** Thẻ đề xuất trong khung chat (đọc lại mỗi lần: khung đóng rồi mở thì dựng lại). */
    card: () => within(screen.getByRole('group', { name: /^Đưa \d+ yêu cầu giao vào chuyến / })),
  }
}

/** Danh sách yêu cầu giao và các truy vấn của chuyến đã bị đánh dấu cũ — việc làm mới sau mỗi yêu cầu vào chuyến vẫn chạy. */
const refreshed = (client: QueryClient) =>
  [['requirements', 'list'], ['trips', '14', 'backend-header']].every((key) => client.getQueryState(key)?.isInvalidated === true)

const pathOf = (router: ReturnType<typeof createMemoryRouter>) => router.state.location.pathname

/** Để mọi lời hứa đang chờ chạy hết. */
const quiet = () => act(() => new Promise((resolve) => setTimeout(resolve, 40)))

const entry = () => {
  const found = assistantSession.get().entries.find((candidate) => candidate.kind === 'ai')
  if (found?.kind !== 'ai') throw new Error('ai entry expected')
  return found
}

test('shows the trip, every requirement and the two buttons — and sends nothing until a button is pressed', async () => {
  const { card, calls, sent } = await askForCard()

  expect(screen.getByRole('group', { name: `Đưa 2 yêu cầu giao vào chuyến ${TRIP}` })).toBeInTheDocument()
  const lines = card().getAllByRole('listitem')
  expect(lines).toHaveLength(2)
  expect(lines[0]).toHaveTextContent('Công ty An Phát')
  expect(lines[0]).toHaveTextContent('Kho Bình Dương')
  expect(lines[0]).toHaveTextContent('Hạn 15:00 28/11/2026')
  expect(lines[0]).toHaveTextContent('2 kiện')
  expect(lines[1]).toHaveTextContent('Siêu thị Bách Hóa')
  expect(lines[1]).toHaveTextContent('Quận 7, TP.HCM')
  expect(lines[1]).toHaveTextContent('Không có hạn')
  expect(lines[1]).toHaveTextContent('5 kiện')
  expect(card().getByRole('button', CONFIRM)).toBeEnabled()
  expect(card().getByRole('button', { name: 'Bỏ qua' })).toBeEnabled()
  expect(card().queryByText(/Thêm yêu cầu sẽ bỏ tuyến/)).not.toBeInTheDocument()

  await quiet()
  expect(sent).toStrictEqual([])
  expect(calls.map((call) => call.path)).toStrictEqual(['/api/assistant/messages'])
})

test('a trip that is already planned says that adding requests drops its optimized route', async () => {
  const { card } = await askForCard({ lines: 1, backToDraft: true })

  expect(card().getByText('Chuyến đang ở Đã lập kế hoạch. Thêm yêu cầu sẽ bỏ tuyến đã tối ưu và đưa chuyến về Nháp.')).toBeInTheDocument()
})

test('a card that is not ASSIGN_REQUIREMENTS is not drawn: the answer stays plain text', async () => {
  await askForCard({ proposal: { type: 'CANCEL_TRIP', tripId: 14, tripCode: TRIP, backToDraft: false, items: LINES } })

  expect(screen.getByText('Mình đã soạn thẻ, bạn kiểm rồi bấm Xác nhận nhé.')).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: /yêu cầu giao vào chuyến/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', CONFIRM)).not.toBeInTheDocument()
})

test('Xác nhận sends one request per requirement, one after the other, then says 2/2 and opens the trip', async () => {
  const { user, card, router, sent, release, client } = await askForCard({ hold: true })

  expect(refreshed(client)).toBe(false)
  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)
  // Lời gọi thứ hai chỉ đi sau khi lời gọi thứ nhất xong
  await quiet()
  expect(sent).toStrictEqual(['31'])
  expect(card().getByRole('status')).toHaveTextContent('Đang đưa vào chuyến…')
  expect(card().queryByRole('button', CONFIRM)).not.toBeInTheDocument()
  expect(card().queryByRole('button', { name: 'Bỏ qua' })).not.toBeInTheDocument()

  release('31')
  await waitFor(() => expect(sent).toStrictEqual(['31', '32']), ANSWER)
  await quiet()
  expect(pathOf(router)).toBe('/chuyen')

  release('32')
  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(card().getByRole('status')).toHaveTextContent(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`)
  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${TRIP}`), ANSWER)
  expect(sent).toStrictEqual(['31', '32'])
  expect(refreshed(client)).toBe(true)
  // Đã ở màn chuyến thì không còn nút mở chuyến (thẻ vẽ lại sau khi router đổi chỗ, nên chờ chứ không hỏi ngay)
  await waitFor(() => expect(card().queryByRole('link', { name: 'Mở chuyến' })).not.toBeInTheDocument(), ANSWER)
  // Khung chat vẫn mở (từ 768 px)
  expect(screen.getByRole('dialog', { name: 'Lumo' })).toBeInTheDocument()
})

test('pressing twice in the same instant, as two cards on the same entry would, still sends each requirement once', async () => {
  const { card, sent, router } = await askForCard()
  const button = card().getByRole('button', CONFIRM)

  act(() => {
    fireEvent.click(button)
    fireEvent.click(button)
  })

  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${TRIP}`), ANSWER)
  expect(sent).toStrictEqual(['31', '32'])
})

test('closing the panel while it runs, and opening it again, neither resends nor loses a result', async () => {
  const { user, card, router, sent, release, client } = await askForCard({ hold: true })
  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  await user.click(screen.getByRole('button', { name: 'Đóng trợ lý' }))
  expect(screen.queryByRole('dialog', { name: 'Lumo' })).not.toBeInTheDocument()
  release('31')
  await waitFor(() => expect(sent).toStrictEqual(['31', '32']), ANSWER)

  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  await screen.findByRole('dialog', { name: 'Lumo' }, PANEL)
  // Mở lại giữa chừng: thẻ biết nó đang chạy, không có nút nào để bấm lần nữa
  expect(card().getByRole('status')).toHaveTextContent('Đang đưa vào chuyến…')
  expect(card().queryByRole('button', CONFIRM)).not.toBeInTheDocument()

  release('32')
  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await quiet()
  expect(sent).toStrictEqual(['31', '32'])
  // Cả hai yêu cầu đi sau khi thẻ đã bị gỡ khỏi màn, mà danh sách vẫn được làm mới
  expect(refreshed(client)).toBe(true)
  // Khung đã đóng lúc chạy nên Lumo không tự mở màn; còn nút Mở chuyến
  expect(pathOf(router)).toBe('/chuyen')
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toHaveAttribute('href', `/chuyen/${TRIP}`)
})

test('a panel that stays closed still records every result', async () => {
  const { user, release, sent, router } = await askForCard({ hold: true })
  await user.click(within(screen.getByRole('group', { name: /^Đưa 2 yêu cầu/ })).getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)
  await user.click(screen.getByRole('button', { name: 'Đóng trợ lý' }))

  release('31', '32')
  await waitFor(() => expect(entry().run.status).toBe('done'), ANSWER)

  expect(sent).toStrictEqual(['31', '32'])
  expect(entry().run.results).toStrictEqual({ 31: { ok: true }, 32: { ok: true } })
  expect(pathOf(router)).toBe('/chuyen')
})

test('one of three requirements refused (409): all three are sent, the card says 2/3 with that line\'s reason, the screen stays and offers "Mở chuyến"', async () => {
  const { user, card, router, sent } = await askForCard({ lines: 3, refused: { 32: 409 } })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/3 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual(['31', '32', '33'])
  expect(card().getByText(`Siêu thị Bách Hóa: ${CONFLICT}`)).toBeInTheDocument()
  expect(card().getAllByText(new RegExp(CONFLICT))).toHaveLength(1)
  await quiet()
  expect(pathOf(router)).toBe('/chuyen')
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toHaveAttribute('href', `/chuyen/${TRIP}`)
  expect(card().queryByRole('button', CONFIRM)).not.toBeInTheDocument()
})

test('"Mở chuyến" takes the user to the trip by its code', async () => {
  const { user, card, router } = await askForCard({ refused: { 32: 409 } })
  await user.click(card().getByRole('button', CONFIRM))

  await user.click(await card().findByRole('link', { name: 'Mở chuyến' }, ANSWER))

  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${TRIP}`), ANSWER)
})

test('"Bỏ qua" sends nothing and leaves "Đã bỏ qua đề xuất này."', async () => {
  const { user, card, sent } = await askForCard()

  await user.click(card().getByRole('button', { name: 'Bỏ qua' }))

  expect(card().getByRole('status')).toHaveTextContent('Đã bỏ qua đề xuất này.')
  expect(card().queryByRole('button', CONFIRM)).not.toBeInTheDocument()
  expect(card().queryByRole('button', { name: 'Bỏ qua' })).not.toBeInTheDocument()
  expect(card().queryAllByRole('listitem')).toHaveLength(0)
  await quiet()
  expect(sent).toStrictEqual([])
})

test.each([
  ['Xác nhận', CONFIRM],
  ['Bỏ qua', { name: 'Bỏ qua' }],
])('after "%s" the buttons are gone, so focus moves into the chat log and Esc still closes the panel', async (_name, button) => {
  const { user, card } = await askForCard({ hold: true })

  await user.click(card().getByRole('button', button))

  expect(screen.getByRole('log')).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog', { name: 'Lumo' })).not.toBeInTheDocument()
})

test('"Bắt đầu lại" while it runs: nothing more is sent, the late result is dropped and nothing breaks', async () => {
  const { user, sent, release } = await askForCard({ hold: true })
  await user.click(within(screen.getByRole('group', { name: /^Đưa 2 yêu cầu/ })).getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  await user.click(screen.getByRole('button', { name: 'Bắt đầu lại' }))
  expect(assistantSession.get().entries).toStrictEqual([])
  release('31', '32')
  await quiet()

  expect(sent).toStrictEqual(['31'])
  expect(assistantSession.get().entries).toStrictEqual([])
  expect(screen.queryByRole('group', { name: /yêu cầu giao vào chuyến/ })).not.toBeInTheDocument()
})

test('another person signing in while it runs: nothing more is sent for the person who left', async () => {
  const { user, sent, release } = await askForCard({ hold: true })
  await user.click(within(screen.getByRole('group', { name: /^Đưa 2 yêu cầu/ })).getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  signInAs(person('US-0003', 'dispatcher'))
  expect(assistantSession.get().entries).toStrictEqual([])
  release('31', '32')
  await quiet()

  expect(sent).toStrictEqual(['31'])
  expect(assistantSession.get().entries).toStrictEqual([])
})

test('signing out while it runs: nothing more is sent, and the card is not left "running"', async () => {
  const { user, sent, release } = await askForCard({ hold: true })
  await user.click(within(screen.getByRole('group', { name: /^Đưa 2 yêu cầu/ })).getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  signInAs(null)
  release('31', '32')
  await quiet()

  expect(sent).toStrictEqual(['31'])
  expect(entry().run.status).toBe('done')
  expect(entry().run.results).toStrictEqual({ 31: { ok: true } })
})

test('going to a full-screen screen with no assistant button while it runs: every requirement still goes in once, and all the results are there when the button is back', async () => {
  const { user, card, router, sent, release } = await askForCard({ hold: true })
  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  await act(() => router.navigate('/kho'))
  expect(screen.queryByRole('button', { name: 'Trợ lý AI' })).not.toBeInTheDocument()
  release('31')
  await waitFor(() => expect(sent).toStrictEqual(['31', '32']), ANSWER)
  release('32')
  await waitFor(() => expect(entry().run.status).toBe('done'), ANSWER)
  await quiet()
  expect(sent).toStrictEqual(['31', '32'])
  expect(entry().run.results).toStrictEqual({ 31: { ok: true }, 32: { ok: true } })
  // Không còn khung chat để Lumo mở chuyến thay: màn vẫn ở chỗ người dùng đứng
  expect(pathOf(router)).toBe('/kho')

  await act(() => router.navigate('/chuyen'))
  expect(await screen.findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
})

test('signing out on a public page while it runs, where the app has no assistant button at all: nothing more is sent', async () => {
  const { user, router, sent, release } = await askForCard({ hold: true })
  await user.click(within(screen.getByRole('group', { name: /^Đưa 2 yêu cầu/ })).getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  await act(() => router.navigate('/gioi-thieu'))
  expect(screen.queryByRole('button', { name: 'Trợ lý AI' })).not.toBeInTheDocument()
  signInAs(null)
  release('31', '32')
  await quiet()

  expect(sent).toStrictEqual(['31'])
  expect(entry().run.status).toBe('done')
  expect(entry().run.results).toStrictEqual({ 31: { ok: true } })
})

/** Các lần hỏi đã tới máy chủ trợ lý (nội dung gửi đi). */
const asked = (calls: readonly { path: string; body: unknown }[]) => calls.filter((call) => call.path === '/api/assistant/messages').map((call) => call.body as Record<string, unknown>)

/** Mở khung chat và hỏi lại đúng câu đầu tiên. */
async function askAgain(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  const dialog = await screen.findByRole('dialog', { name: 'Lumo' }, PANEL)
  await user.type(within(dialog).getByRole('textbox', { name: 'Câu hỏi của bạn' }), `Đưa các yêu cầu đang chờ vào chuyến ${TRIP}{Enter}`)
}

/**
 * Ở chế độ Keycloak `User.id` là mã của tài khoản mẫu cùng vai trò, nên hai người thật cùng vai trò có cùng mã: người nhận ra nhau bằng cả email
 * (`signedInKey`). Người thứ hai đăng nhập sau người thứ nhất trong cùng tab (màn đăng nhập không có nút trợ lý) không thấy cuộc trò chuyện của
 * người đầu, và câu hỏi đầu của họ không nói tiếp hội thoại ở máy chủ của người đầu.
 */
test('another person with the same user id but another email signing in after a sign-out: no old conversation, no old server conversation', async () => {
  const { user, calls } = await askForCard()
  expect(assistantSession.conversationId('app')).toBe('c-1')

  signInAs(null)
  signInAs(person('US-0002', 'dispatcher', 'binh.tran@congty-khac.vn'))

  expect(assistantSession.get().entries).toStrictEqual([])
  expect(assistantSession.get().open).toBe(false)
  expect(assistantSession.conversationId('app')).toBeNull()
  await askAgain(user)
  await waitFor(() => expect(asked(calls)).toHaveLength(2), ANSWER)
  expect(asked(calls)[1]).not.toHaveProperty('conversationId')
})

test('the same person signing in again, even with the email written differently: the conversation is kept and continued', async () => {
  const { user, calls } = await askForCard()

  signInAs(null)
  signInAs(person('US-0002', 'dispatcher', '  US-0002@LongBinh.vn '))

  expect(assistantSession.get().entries.some((candidate) => candidate.kind === 'ai')).toBe(true)
  expect(assistantSession.conversationId('app')).toBe('c-1')
  expect(await screen.findByRole('group', { name: /^Đưa 2 yêu cầu/ }, ANSWER)).toBeInTheDocument()
  await user.type(within(screen.getByRole('dialog', { name: 'Lumo' })).getByRole('textbox', { name: 'Câu hỏi của bạn' }), `Đưa các yêu cầu đang chờ vào chuyến ${TRIP}{Enter}`)
  await waitFor(() => expect(asked(calls)).toHaveLength(2), ANSWER)
  expect(asked(calls)[1]).toHaveProperty('conversationId', 'c-1')
})

test('a profile refresh that does not change the email keeps the conversation and the card that is running', async () => {
  const { user, card, sent, release } = await askForCard({ hold: true })
  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  signInAs({ ...person('US-0002', 'dispatcher'), fullName: 'Nguyễn Văn An (đã sửa hồ sơ)' })
  expect(assistantSession.get().entries.some((candidate) => candidate.kind === 'ai')).toBe(true)
  release('31', '32')

  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual(['31', '32'])
})

test('another person with the same user id but another email signing in while it runs: nothing more is sent', async () => {
  const { user, card, sent, release } = await askForCard({ hold: true })
  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  signInAs(person('US-0002', 'dispatcher', 'binh.tran@congty-khac.vn'))
  expect(assistantSession.get().entries).toStrictEqual([])
  release('31', '32')
  await quiet()

  expect(sent).toStrictEqual(['31'])
  expect(assistantSession.get().entries).toStrictEqual([])
})

test('the same, on a screen with no assistant button at all: the person who runs it is known without any button', async () => {
  const { user, router, card, sent, release } = await askForCard({ hold: true })
  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  await act(() => router.navigate('/kho'))
  signInAs(person('US-0002', 'dispatcher', 'binh.tran@congty-khac.vn'))
  release('31', '32')
  await quiet()

  expect(sent).toStrictEqual(['31'])
  expect(entry().run.status).toBe('done')
  expect(entry().run.results).toStrictEqual({ 31: { ok: true } })
})

test('a run that was cut short says which lines were not sent, and the same person coming back does not restart it', async () => {
  const { user, sent, release } = await askForCard({ hold: true })
  await user.click(within(screen.getByRole('group', { name: /^Đưa 2 yêu cầu/ })).getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  signInAs(null)
  release('31', '32')
  await quiet()
  signInAs(person('US-0002', 'dispatcher'))

  const stopped = within(await screen.findByRole('group', { name: /^Đưa 2 yêu cầu/ }, ANSWER))
  expect(stopped.getByRole('status')).toHaveTextContent(`Đã đưa 1/2 yêu cầu vào chuyến ${TRIP}.`)
  expect(stopped.getByText('Siêu thị Bách Hóa: chưa gửi.')).toBeInTheDocument()
  expect(stopped.queryByText(/Công ty An Phát/)).not.toBeInTheDocument()
  await quiet()
  expect(sent).toStrictEqual(['31'])
})

test('a run where every line was tried never says "chưa gửi"', async () => {
  const { user, card } = await askForCard({ refused: { 32: 409 } })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 1/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(card().getByText(`Siêu thị Bách Hóa: ${CONFLICT}`)).toBeInTheDocument()
  expect(card().queryByText(/chưa gửi/)).not.toBeInTheDocument()
})

test('the user went to another screen while it runs: every requirement still goes in, but Lumo does not pull them back', async () => {
  const { user, card, router, sent, release } = await askForCard({ hold: true })
  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)
  await act(() => router.navigate('/doi-xe'))

  release('31', '32')
  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await quiet()

  expect(pathOf(router)).toBe('/doi-xe')
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toBeInTheDocument()
})

test('a user who may not edit trips sees the card without the confirm button', async () => {
  const { card } = await askForCard({ role: 'warehouse' })

  expect(card().getAllByRole('listitem')).toHaveLength(2)
  expect(card().queryByRole('button', CONFIRM)).not.toBeInTheDocument()
  expect(card().getByRole('button', { name: 'Bỏ qua' })).toBeInTheDocument()
})

test('on a phone the sheet closes before Lumo opens the trip', async () => {
  media = installMatchMedia({ '(max-width: 767.98px)': true })
  const { user, card, router } = await askForCard()

  await user.click(card().getByRole('button', CONFIRM))

  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${TRIP}`), ANSWER)
  expect(screen.queryByRole('dialog', { name: 'Lumo' })).not.toBeInTheDocument()
  expect(assistantSession.get().open).toBe(false)
})

test('a requirement that fails is reported in the words of the app, never the raw server text', async () => {
  const { user, card } = await askForCard({ lines: 1, refused: { 31: 500 } })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 0/1 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(card().getByText('Công ty An Phát: Máy chủ gặp lỗi. Thử lại sau.')).toBeInTheDocument()
  expect(card().queryByText(/NullPointer/)).not.toBeInTheDocument()
})
