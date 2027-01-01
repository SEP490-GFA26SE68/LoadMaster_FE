import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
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

/**
 * Danh sách yêu cầu giao đang mở trên một màn (có người xem nó): lần tải đầu trả ngay, mọi lần **tải lại** bị giữ tới `release()` — như màn tải chậm.
 * `loads` đếm số lần tải; mỗi yêu cầu vào chuyến mà chờ tải lại xong thì vòng gửi đứng ở đó, nên đây là cách thấy thẻ có chờ màn tải lại hay không.
 */
function watchedLists() {
  let loads = 0
  let release = () => {}
  const held = new Promise<unknown[]>((resolve) => { release = () => resolve([]) })
  return {
    get loads() { return loads },
    release: () => release(),
    load: (): Promise<unknown[]> => {
      loads += 1
      return loads === 1 ? Promise.resolve([]) : held
    },
  }
}
type WatchedLists = ReturnType<typeof watchedLists>

function ListWatcher({ lists }: { lists: WatchedLists }) {
  useQuery({ queryKey: ['requirements', 'list'], queryFn: lists.load })
  return null
}

const person = (id: string, role: Role, email = `${id.toLowerCase()}@longbinh.vn`): MockUser => ({ id, fullName: 'Nguyễn Văn An', email, role, status: 'active' })

const LINES = [
  { requirementId: 31, customerName: 'Công ty An Phát', destination: 'Kho Bình Dương', deadline: '2026-11-28T15:00:00', packages: 2 },
  { requirementId: 32, customerName: 'Siêu thị Bách Hóa', destination: 'Quận 7, TP.HCM', deadline: null, packages: 5 },
  { requirementId: 33, customerName: 'Nhà sách Phương Nam', destination: 'Thủ Đức', deadline: '2026-11-29T09:30:00', packages: 1 },
]

const CONFIRM = { name: 'Xác nhận đưa vào chuyến' }
/**
 * Lỗi thật của máy chủ khi yêu cầu đã không còn chờ xếp chuyến (`TripServiceImpl.assignRequirementToTrip`): 400, `INVALID_DELIVERY_REQUIREMENT_TRANSITION`. Mã đó
 * trả cho mọi ca "yêu cầu không còn PENDING hay đã có chuyến / điểm giao" — chuyến khác, **chính chuyến này** (người khác hay thẻ khác vừa đưa vào), hay đã
 * lên đường — nên thẻ nói câu đúng cho cả ba, không nói "chuyến khác". Câu chung của `apiErrors` ("không chuyển được sang trạng thái này") không đổi.
 */
const NOT_WAITING = 'Yêu cầu này không còn chờ xếp chuyến, có thể đã được đưa vào một chuyến (kể cả chuyến này).'
const TRANSITION_GENERIC = 'Yêu cầu giao không chuyển được sang trạng thái này.'
const PLANNED_WARNING = 'Chuyến đang ở Đã lập kế hoạch. Thêm yêu cầu sẽ bỏ thứ tự điểm giao đã chốt và tuyến đang có, làm phương án xếp hàng thành lỗi thời (phải chốt lại thứ tự, tối ưu và duyệt lại) và đưa chuyến về Nháp.'
const MAY_DROP_WARNING = 'Nếu chuyến đã chốt thứ tự điểm giao hay có phương án xếp hàng, thêm yêu cầu sẽ bỏ thứ tự đã chốt và tuyến, làm phương án lỗi thời và đưa chuyến về Nháp.'
/** Đúng cho cả hai ca bị chặn: đang ở chế độ Chỉnh sửa (có thể chưa có bản chỉnh nào) hay đã bấm Xem mà bản chỉnh còn đó. */
const EDITS_PENDING = 'Khung 3D đang ở chế độ Chỉnh sửa hoặc có bản chỉnh chưa duyệt. Duyệt hoặc hoàn tác bản chỉnh, bấm Xem, rồi bấm lại.'

/** Planner bản máy chủ đang mở (đăng ký với cầu nối của trợ lý), có hay không bản chỉnh chưa duyệt. */
const planner = (state: { mode?: 'view' | 'edit'; hasEdits?: boolean }): ViewerHandle => ({
  tripCode: TRIP, loadPlanId: 7, selectedPackageCode: null, mode: state.mode ?? 'view', hasEdits: state.hasEdits ?? false, totalSteps: 0,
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
  vi.useRealTimers()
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
  /** Mã yêu cầu bị máy chủ từ chối và mã HTTP của lời từ chối (400: người khác đưa vào chuyến trước, kèm mã `INVALID_DELIVERY_REQUIREMENT_TRANSITION` như máy chủ thật). */
  refused?: Readonly<Record<string, number>>
  /** Tên chuyến máy chủ mới gửi kèm thẻ (`tripName`); vắng là máy chủ cũ. */
  tripName?: string | null
  /** Giờ (ISO) của đồng hồ giả — chỉ `Date` — lúc hỏi: câu trả lời, và thẻ, về lúc đó ("Soạn lúc …"). Vắng là giờ thật. */
  now?: string
  /** Có người đang xem danh sách yêu cầu giao (`watchedLists`): đếm số lần nó được tải, và giữ mọi lần tải lại. */
  lists?: WatchedLists
  /** Mã yêu cầu mà lời gọi tới máy chủ mất mạng (`fetch` ném `TypeError`, app đổi thành `NETWORK_ERROR`); lời gọi vẫn được tính là đã đi. */
  offline?: readonly string[]
  /** Máy chủ trả `proposal` này thay cho thẻ thường (thử thẻ lỗi). */
  proposal?: unknown
}

type Deferred = { promise: Promise<void>; resolve: () => void }

async function askForCard({ role = 'dispatcher', at = '/chuyen', lines = 2, backToDraft = false, hold = false, refused = {}, tripName, now, lists, offline = [], proposal }: Options = {}) {
  if (now !== undefined) vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) })
  const proposalDto = proposal !== undefined
    ? proposal
    : { type: 'ASSIGN_REQUIREMENTS', tripId: 14, tripCode: TRIP, ...(tripName !== undefined ? { tripName } : {}), backToDraft, items: LINES.slice(0, lines) }
  const routes = Object.fromEntries(
    LINES.map(({ requirementId }) => [
      `POST ${ASSIGN}${requirementId}`,
      refused[requirementId] === undefined
        ? { body: envelope({ id: requirementId }) }
        : {
            status: refused[requirementId],
            // 400: lỗi thật khi yêu cầu không còn PENDING hay đã có chuyến (người khác vừa đưa vào chuyến); lỗi khác: không có mã
            body: { success: false, ...(refused[requirementId] === 400 ? { code: 'INVALID_DELIVERY_REQUIREMENT_TRANSITION' } : {}), message: 'NullPointerException at TripService.java:88' },
          },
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
      if (offline.includes(id)) throw new TypeError('Failed to fetch')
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
        {lists === undefined ? null : <ListWatcher lists={lists} />}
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

/** Danh sách yêu cầu giao và các truy vấn của chuyến đã bị đánh dấu cũ — việc làm mới (một lần, sau yêu cầu cuối) đã chạy. */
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
  expect(card().queryByText(/Chuyến đang ở Đã lập kế hoạch/)).not.toBeInTheDocument()

  await quiet()
  expect(sent).toStrictEqual([])
  expect(calls.map((call) => call.path)).toStrictEqual(['/api/assistant/messages'])
})

/**
 * Máy chủ mới gửi thêm tên chuyến (`tripName`): một dòng nhỏ ngay dưới tiêu đề. Tiêu đề vẫn dùng mã chuyến (mã là thứ người dùng gõ và thấy ở mọi màn);
 * máy chủ cũ không gửi tên thì không có dòng đó.
 */
test('the trip name is in the small line right under the title, and the title still carries the trip code', async () => {
  const { card } = await askForCard({ tripName: 'Tuyến Bình Dương sáng' })

  const title = card().getByText(`Đưa 2 yêu cầu giao vào chuyến ${TRIP}`)
  const name = card().getByText('Tuyến Bình Dương sáng')
  expect(title.nextElementSibling).toContainElement(name)
  expect(title).not.toHaveTextContent('Tuyến Bình Dương sáng')
})

test.each([['an older server that sends no name', undefined], ['a name of spaces only', '   '], ['an empty name', ''], ['a null name', null]])(
  'with %s the line under the title has no name, only the time',
  async (_name, tripName) => {
    const { card } = await askForCard({ tripName })

    const title = card().getByText(`Đưa 2 yêu cầu giao vào chuyến ${TRIP}`)
    expect(title.nextElementSibling).toHaveTextContent(/^Soạn lúc \d{2}:\d{2}$/)
    expect(screen.getByRole('group', { name: `Đưa 2 yêu cầu giao vào chuyến ${TRIP}` })).not.toHaveTextContent('null')
  },
)

/**
 * Giờ soạn thẻ: dưới tiêu đề, chung dòng nhỏ với tên chuyến, là lúc câu trả lời về tới app (không phải lúc máy chủ soạn hay lúc người dùng xem).
 * Chỉ khi thẻ còn chờ bấm hay đang chạy — thẻ để lâu thì người dùng biết nó cũ cỡ nào trước khi bấm; xong rồi hay bỏ qua rồi thì giờ ấy không còn ích gì.
 */
test('under the title the card says when it was prepared: the moment the answer reached the app', async () => {
  const { card } = await askForCard({ tripName: 'Tuyến Bình Dương sáng', now: '2026-11-29T07:05:00Z' })

  const line = card().getByText(`Đưa 2 yêu cầu giao vào chuyến ${TRIP}`).nextElementSibling
  expect(line).toHaveTextContent('Tuyến Bình Dương sáng')
  expect(line).toHaveTextContent('Soạn lúc 14:05')
  expect(entry().preparedAt).toBe('2026-11-29T07:05:00.000Z')
})

test('the prepared time stays while it runs and is gone once the card is done', async () => {
  const { user, card, release } = await askForCard({ hold: true, now: '2026-11-29T07:05:00Z' })
  expect(card().getByText('Soạn lúc 14:05')).toBeInTheDocument()

  await user.click(card().getByRole('button', CONFIRM))
  expect(card().getByRole('status')).toHaveTextContent('Đang đưa vào chuyến…')
  expect(card().getByText('Soạn lúc 14:05')).toBeInTheDocument()

  release('31', '32')
  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByText(/Soạn lúc/)).not.toBeInTheDocument()
})

test('the prepared time is gone from a card that was skipped, and the trip name stays', async () => {
  const { user, card } = await askForCard({ tripName: 'Tuyến Bình Dương sáng', now: '2026-11-29T07:05:00Z' })

  await user.click(card().getByRole('button', { name: 'Bỏ qua' }))

  expect(card().queryByText(/Soạn lúc/)).not.toBeInTheDocument()
  expect(card().getByText('Tuyến Bình Dương sáng')).toBeInTheDocument()
})

test('the prepared time is the one of the moment of the answer, also when the panel is closed and opened again later', async () => {
  const { user, card } = await askForCard({ now: '2026-11-29T07:05:00Z' })
  await user.click(screen.getByRole('button', { name: 'Đóng trợ lý' }))
  vi.setSystemTime(new Date('2026-11-29T09:40:00Z'))

  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  await screen.findByRole('dialog', { name: 'Lumo' }, PANEL)

  expect(card().getByText('Soạn lúc 14:05')).toBeInTheDocument()
})

test('a trip that is already planned says that adding requests drops its confirmed stop order and route', async () => {
  const { card } = await askForCard({ lines: 1, backToDraft: true })

  expect(card().getByText(PLANNED_WARNING)).toBeInTheDocument()
  // một câu cảnh báo, không hai
  expect(card().queryByText(MAY_DROP_WARNING)).not.toBeInTheDocument()
  expect(card().getByText(PLANNED_WARNING).querySelector('svg')).not.toBeNull()
})

/**
 * Xác nhận trên chuyến Đã lập kế hoạch bỏ thứ tự điểm giao đã chốt và tuyến, làm mọi phương án xếp hàng của chuyến lỗi thời (chưa duyệt) và đưa chuyến về Nháp; thẻ soạn lúc
 * chuyến còn Nháp có thể được bấm sau khi chuyến đã Đã lập kế hoạch. Nên thẻ nào cũng có một câu cảnh báo khi còn mở hay đang chạy.
 */
test('a card that was drafted for a Draft trip still warns that a planned trip loses its route and plans, in a quieter look', async () => {
  const { user, card, release } = await askForCard({ hold: true })

  const warning = card().getByText(MAY_DROP_WARNING)
  expect(warning).toBeInTheDocument()
  expect(warning.querySelector('svg')).toBeNull()
  expect(warning.className).toMatch(/text-ink-3|text-ink-2/)

  await user.click(card().getByRole('button', CONFIRM))
  expect(card().getByText(MAY_DROP_WARNING)).toBeInTheDocument()
  release('31', '32')
  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByText(MAY_DROP_WARNING)).not.toBeInTheDocument()
})

test('the warning goes with the card when it is skipped', async () => {
  const { user, card } = await askForCard({ lines: 1 })

  await user.click(card().getByRole('button', { name: 'Bỏ qua' }))

  expect(card().queryByText(MAY_DROP_WARNING)).not.toBeInTheDocument()
})

/**
 * Planner đang Chỉnh sửa hay còn bản chỉnh chưa Duyệt: gửi yêu cầu vào chuyến làm phương án của chuyến lỗi thời, bản chỉnh mất công — nên bấm Xác nhận lúc
 * đó không gửi gì, thẻ giữ nguyên và nói lý do ở vùng `status`. Hết bản chỉnh thì bấm lại gửi bình thường.
 */
test.each([
  ['unapproved edits', { hasEdits: true }],
  ['edit mode', { mode: 'edit' as const }],
])('Xác nhận while the 3D view has %s sends nothing and keeps the card; once they are gone it sends', async (_name, state) => {
  const { user, card, sent } = await askForCard()
  registerViewer(planner(state))

  await user.click(card().getByRole('button', CONFIRM))
  await quiet()

  expect(sent).toStrictEqual([])
  expect(card().getByRole('status')).toHaveTextContent(EDITS_PENDING)
  expect(card().getByRole('button', CONFIRM)).toBeEnabled()
  expect(card().getByRole('button', { name: 'Bỏ qua' })).toBeEnabled()
  expect(card().getAllByRole('listitem')).toHaveLength(2)
  expect(entry().run.status).toBe('open')
  expect(screen.getByRole('log')).not.toHaveFocus()

  unregisterViewer()
  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual(['31', '32'])
  expect(card().queryByText(EDITS_PENDING)).not.toBeInTheDocument()
})

/**
 * Bấm lần hai khi khung 3D vẫn chặn: chữ y hệt lần đầu nên nếu phần tử chỉ giữ nguyên thì vùng `status` không có gì thay đổi. Mỗi lần bị chặn là một phần tử mới
 * (`key` đổi theo số lần bấm), để trình đọc màn hình có thay đổi mà đọc — người dùng bấm lần hai chính vì chưa biết vì sao không có gì xảy ra (chưa thử với trình đọc thật).
 */
test('pressing again while the 3D view still blocks it puts the reason in the status region again, as a new element', async () => {
  const { user, card, sent } = await askForCard()
  registerViewer(planner({ mode: 'edit' }))

  await user.click(card().getByRole('button', CONFIRM))
  const first = card().getByText(EDITS_PENDING)
  await user.click(card().getByRole('button', CONFIRM))
  const second = card().getByText(EDITS_PENDING)

  expect(first).not.toBe(second)
  expect(first).not.toBeInTheDocument()
  expect(card().getAllByText(EDITS_PENDING)).toHaveLength(1)
  expect(card().getByRole('status')).toContainElement(second)
  expect(sent).toStrictEqual([])
})

test('a Planner that is open without edits does not hold the card back', async () => {
  const { user, card, sent } = await askForCard({ lines: 1 })
  registerViewer(planner({}))

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 1/1 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual(['31'])
})

/**
 * Đã ở màn chuyến thì không có "Mở chuyến" và Lumo không đi đâu — kể cả khi màn chuyến mở bằng mã số (`/chuyen/14`, như màn Yêu cầu giao mở) chứ không bằng
 * mã chuyến. Màn con của chuyến (`/chuyen/14/toi-uu`) không phải màn chuyến.
 */
test.each(['/chuyen/14', `/chuyen/${TRIP}`, `/chuyen/${TRIP.toLowerCase()}`, '/chuyen/14?tab=yeu-cau'])('at %s the run goes in but Lumo does not navigate and there is no "Mở chuyến"', async (at) => {
  const { user, card, router, sent } = await askForCard({ at })
  const before = router.state.location.pathname

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await quiet()
  expect(sent).toStrictEqual(['31', '32'])
  expect(pathOf(router)).toBe(before)
  expect(card().queryByRole('link', { name: 'Mở chuyến' })).not.toBeInTheDocument()
})

test('at the trip screen by number with a line that failed: still no "Mở chuyến"', async () => {
  const { user, card, router } = await askForCard({ at: '/chuyen/14', lines: 3, refused: { 32: 400 } })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/3 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(pathOf(router)).toBe('/chuyen/14')
  expect(card().queryByRole('link', { name: 'Mở chuyến' })).not.toBeInTheDocument()
})

test('a sub-screen of the trip is not "the trip screen": Lumo opens the trip from it', async () => {
  const { user, card, router } = await askForCard({ at: '/chuyen/14/toi-uu' })

  await user.click(card().getByRole('button', CONFIRM))

  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${TRIP}`), ANSWER)
})

test('a sub-screen of the trip is not "the trip screen": with a failed line the link is offered', async () => {
  const { user, card } = await askForCard({ at: '/chuyen/14/toi-uu', refused: { 32: 400 } })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByRole('link', { name: 'Mở chuyến' }, ANSWER)).toHaveAttribute('href', `/chuyen/${TRIP}`)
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

/**
 * Màn không phải chờ tải lại giữa các yêu cầu: thẻ gửi lần lượt, làm mới danh sách yêu cầu giao và các truy vấn của chuyến **một lần** sau yêu cầu cuối (kể cả
 * khi dừng giữa chừng hay có dòng lỗi, miễn đã có ít nhất một yêu cầu được gửi), không chờ việc làm mới để báo xong. Một màn tải chậm (ở đây: lần tải lại
 * không bao giờ xong) vì thế không giữ thẻ lại.
 */
test('a slow reload of the lists never holds the card: every requirement goes in, "2/2" is said and the trip opens, with one reload at the end', async () => {
  const lists = watchedLists()
  const { user, card, router, sent, client } = await askForCard({ lists })
  await waitFor(() => expect(lists.loads).toBe(1))

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual(['31', '32'])
  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${TRIP}`), ANSWER)
  await waitFor(() => expect(lists.loads).toBe(2), ANSWER)
  expect(refreshed(client)).toBe(true)
})

test('the screens are marked old before Lumo opens the trip, so the trip screen loads fresh data', async () => {
  const { user, card, router, client } = await askForCard()
  let freshWhenOpened: boolean | undefined
  router.subscribe((state) => {
    if (state.location.pathname === `/chuyen/${TRIP}`) freshWhenOpened = refreshed(client)
  })

  await user.click(card().getByRole('button', CONFIRM))

  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${TRIP}`), ANSWER)
  expect(freshWhenOpened).toBe(true)
})

test('one reload after the last requirement even when a line failed in the middle', async () => {
  const lists = watchedLists()
  const { user, card, sent } = await askForCard({ lists, lines: 3, refused: { 32: 400 } })
  await waitFor(() => expect(lists.loads).toBe(1))

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/3 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual(['31', '32', '33'])
  await waitFor(() => expect(lists.loads).toBe(2), ANSWER)
})

/**
 * Làm mới khi **đã có ít nhất một yêu cầu được gửi** (vào được hay lỗi): lời báo "không còn chờ xếp chuyến" nghĩa là danh sách trên màn đã cũ, và một yêu cầu
 * báo mất mạng / hết giờ có thể đã tới máy chủ. Chỉ khi không gửi gì (việc chạy bị dừng trước yêu cầu đầu) mới không làm mới.
 */
test('one reload at the end when every request failed: one invalidation of the requirements and one of the trips', async () => {
  const lists = watchedLists()
  const { user, card, client } = await askForCard({ lists, lines: 2, refused: { 31: 400, 32: 400 } })
  await waitFor(() => expect(lists.loads).toBe(1))
  const invalidate = vi.spyOn(client, 'invalidateQueries')

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 0/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  await waitFor(() => expect(lists.loads).toBe(2), ANSWER)
  expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toStrictEqual([['requirements'], ['trips']])
  expect(refreshed(client)).toBe(true)
})

test('a reload that throws on the spot never leaves the card at "Đang đưa vào chuyến…": it still says "2/2" and opens the trip', async () => {
  const { user, card, router, client } = await askForCard()
  vi.spyOn(client, 'invalidateQueries').mockImplementation(() => {
    throw new Error('reload broke')
  })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(card().queryByText('Đang đưa vào chuyến…')).not.toBeInTheDocument()
  await waitFor(() => expect(pathOf(router)).toBe(`/chuyen/${TRIP}`), ANSWER)
})

test('no reload when nothing was sent: the run was cut before the first request', async () => {
  const lists = watchedLists()
  const { user, card, sent, client } = await askForCard({ lists, lines: 2 })
  await waitFor(() => expect(lists.loads).toBe(1))
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  // Việc chạy bị dừng ngay trước yêu cầu đầu (đăng xuất, "Bắt đầu lại"…)
  vi.spyOn(assistantSession, 'proposalRunning').mockReturnValue(false)

  await user.click(card().getByRole('button', CONFIRM))

  await waitFor(() => expect(entry().run.status).toBe('done'), ANSWER)
  await quiet()
  expect(sent).toStrictEqual([])
  expect(invalidate).not.toHaveBeenCalled()
  expect(lists.loads).toBe(1)
  expect(refreshed(client)).toBe(false)
})

test('a run cut short after one requirement went in still reloads once', async () => {
  const lists = watchedLists()
  const { user, card, sent, release, client } = await askForCard({ lists, hold: true })
  await waitFor(() => expect(lists.loads).toBe(1))
  await user.click(card().getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  signInAs(null)
  release('31', '32')

  // Làm mới chạy sau khi vòng gửi đã dừng, nên khi nó tới thì không còn yêu cầu nào được gửi thêm
  await waitFor(() => expect(lists.loads).toBe(2), ANSWER)
  expect(sent).toStrictEqual(['31'])
  expect(refreshed(client)).toBe(true)
})

test('"Bắt đầu lại" while the first requirement is in flight: it goes in, so the lists are reloaded once, and nothing else is sent', async () => {
  const lists = watchedLists()
  const { user, sent, release, client } = await askForCard({ lists, hold: true })
  await waitFor(() => expect(lists.loads).toBe(1))
  await user.click(within(screen.getByRole('group', { name: /^Đưa 2 yêu cầu/ })).getByRole('button', CONFIRM))
  await waitFor(() => expect(sent).toStrictEqual(['31']), ANSWER)

  await user.click(screen.getByRole('button', { name: 'Bắt đầu lại' }))
  release('31', '32')

  await waitFor(() => expect(lists.loads).toBe(2), ANSWER)
  expect(sent).toStrictEqual(['31'])
  expect(refreshed(client)).toBe(true)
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

test('one of three requirements refused (400 INVALID_DELIVERY_REQUIREMENT_TRANSITION): all three are sent, the card says 2/3 with that line\'s reason, the screen stays and offers "Mở chuyến"', async () => {
  const { user, card, router, sent } = await askForCard({ lines: 3, refused: { 32: 400 } })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/3 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual(['31', '32', '33'])
  // tên khách kèm điểm đến: hai yêu cầu của một khách vẫn phân biệt được
  expect(card().getByText(`Siêu thị Bách Hóa (Quận 7, TP.HCM): ${NOT_WAITING}`)).toBeInTheDocument()
  expect(card().getAllByText(new RegExp(NOT_WAITING.replace(/[()]/g, '\\$&')))).toHaveLength(1)
  // câu riêng của thẻ thay cho câu chung "không chuyển được sang trạng thái này"
  expect(card().queryByText(new RegExp(TRANSITION_GENERIC))).not.toBeInTheDocument()
  expect(card().queryByText(/NullPointer/)).not.toBeInTheDocument()
  await quiet()
  expect(pathOf(router)).toBe('/chuyen')
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toHaveAttribute('href', `/chuyen/${TRIP}`)
  expect(card().queryByRole('button', CONFIRM)).not.toBeInTheDocument()
})

test('the "Mở chuyến" group is not read out again by the chat log (aria-live off), like the links of an old answer', async () => {
  const { user, card } = await askForCard({ refused: { 32: 400 } })

  await user.click(card().getByRole('button', CONFIRM))

  const link = await card().findByRole('link', { name: 'Mở chuyến' }, ANSWER)
  expect(link.parentElement).toHaveAttribute('aria-live', 'off')
})

test('"Mở chuyến" takes the user to the trip by its code', async () => {
  const { user, card, router } = await askForCard({ refused: { 32: 400 } })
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
  expect(stopped.getByText('Siêu thị Bách Hóa (Quận 7, TP.HCM): chưa gửi.')).toBeInTheDocument()
  expect(stopped.queryByText(/Công ty An Phát/)).not.toBeInTheDocument()
  await quiet()
  expect(sent).toStrictEqual(['31'])
})

/**
 * Mất mạng (`NETWORK_ERROR`) hay máy chủ không trả lời kịp (`TIMEOUT`) thì các yêu cầu sau cũng sẽ hỏng: việc chạy dừng ngay ở yêu cầu đó, các yêu cầu sau là
 * "chưa gửi" và không ai gửi lại khi có mạng. Lỗi khác của máy chủ (từ chối yêu cầu này, lỗi 5xx) chỉ là lỗi của dòng đó, các dòng sau vẫn đi.
 */
test('a requirement that fails with NETWORK_ERROR stops the run: the next ones are "chưa gửi", the trip is not opened, and the one that went in is reloaded', async () => {
  const lists = watchedLists()
  const { user, card, router, sent, client } = await askForCard({ lists, lines: 3, offline: ['32'] })
  await waitFor(() => expect(lists.loads).toBe(1))

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 1/3 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(card().getByText('Siêu thị Bách Hóa (Quận 7, TP.HCM): Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.')).toBeInTheDocument()
  expect(card().getByText('Nhà sách Phương Nam (Thủ Đức): chưa gửi.')).toBeInTheDocument()
  expect(card().queryByText(/Công ty An Phát/)).not.toBeInTheDocument()
  await waitFor(() => expect(lists.loads).toBe(2), ANSWER)
  expect(sent).toStrictEqual(['31', '32'])
  expect(pathOf(router)).toBe('/chuyen')
  expect(card().getByRole('link', { name: 'Mở chuyến' })).toHaveAttribute('href', `/chuyen/${TRIP}`)
  expect(refreshed(client)).toBe(true)
})

test('the very first requirement offline: only that one is tried, the rest are "chưa gửi", and the lists are reloaded once (it may have reached the server)', async () => {
  const lists = watchedLists()
  const { user, card, sent, client } = await askForCard({ lists, lines: 3, offline: ['31'] })
  await waitFor(() => expect(lists.loads).toBe(1))

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 0/3 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(card().getByText('Công ty An Phát (Kho Bình Dương): Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.')).toBeInTheDocument()
  expect(card().getByText('Siêu thị Bách Hóa (Quận 7, TP.HCM): chưa gửi.')).toBeInTheDocument()
  expect(card().getByText('Nhà sách Phương Nam (Thủ Đức): chưa gửi.')).toBeInTheDocument()
  await waitFor(() => expect(lists.loads).toBe(2), ANSWER)
  expect(sent).toStrictEqual(['31'])
  expect(refreshed(client)).toBe(true)
})

test('when the network comes back nothing is sent by itself, and the card has no button to send the rest', async () => {
  const { user, card, sent } = await askForCard({ lines: 3, offline: ['32'] })
  await user.click(card().getByRole('button', CONFIRM))
  expect(await card().findByText(`Đã đưa 1/3 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()

  act(() => { window.dispatchEvent(new Event('online')) })
  await quiet()

  expect(sent).toStrictEqual(['31', '32'])
  expect(card().queryByRole('button', CONFIRM)).not.toBeInTheDocument()
  expect(card().getByText('Nhà sách Phương Nam (Thủ Đức): chưa gửi.')).toBeInTheDocument()
})

test('a server error (500) on one requirement is only that line failing: the next ones are still sent', async () => {
  const { user, card, sent } = await askForCard({ lines: 3, refused: { 31: 500 } })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 2/3 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(sent).toStrictEqual(['31', '32', '33'])
  expect(card().queryByText(/chưa gửi/)).not.toBeInTheDocument()
})

test('a run where every line was tried never says "chưa gửi"', async () => {
  const { user, card } = await askForCard({ refused: { 32: 400 } })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 1/2 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(card().getByText(`Siêu thị Bách Hóa (Quận 7, TP.HCM): ${NOT_WAITING}`)).toBeInTheDocument()
  expect(card().queryByText(/chưa gửi/)).not.toBeInTheDocument()
})

/**
 * Câu riêng "không còn chờ xếp chuyến" chỉ dành cho mã `INVALID_DELIVERY_REQUIREMENT_TRANSITION`; mọi lỗi khác trên thẻ vẫn nói bằng câu chung của app
 * (`dataErrorMessage`) — kể cả 400 không kèm mã (phong bì không có `code` thì mã suy từ HTTP: `BAD_REQUEST`).
 */
test('only that error code gets the "no longer waiting" sentence; another refusal keeps the general sentence of the app', async () => {
  const { user, card } = await askForCard({ lines: 3, refused: { 31: 409, 33: 500 } })

  await user.click(card().getByRole('button', CONFIRM))

  expect(await card().findByText(`Đã đưa 1/3 yêu cầu vào chuyến ${TRIP}.`, {}, ANSWER)).toBeInTheDocument()
  expect(card().getByText('Công ty An Phát (Kho Bình Dương): Dữ liệu bị trùng hoặc đã thay đổi trên máy chủ. Tải lại rồi thử lại.')).toBeInTheDocument()
  expect(card().getByText('Nhà sách Phương Nam (Thủ Đức): Máy chủ gặp lỗi. Thử lại sau.')).toBeInTheDocument()
  expect(card().queryByText(new RegExp('không còn chờ xếp chuyến'))).not.toBeInTheDocument()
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
  expect(card().getByText('Công ty An Phát (Kho Bình Dương): Máy chủ gặp lỗi. Thử lại sau.')).toBeInTheDocument()
  expect(card().queryByText(/NullPointer/)).not.toBeInTheDocument()
})
