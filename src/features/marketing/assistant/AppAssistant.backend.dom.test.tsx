import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { createMemoryRouter, MemoryRouter, RouterProvider, useBlocker } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { TripFormLeaveDialog } from '@/features/trips/TripFormLeaveDialog'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeCall } from '@/test/fake-backend'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import type { Role } from '@/types/user'
import { AppAssistant } from './AppAssistant'
import { assistantSession } from './assistant-session'
import { registerViewer, unregisterViewer } from './viewer-bridge'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['assistant']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'assistant',
}))

type MockUser = { id: string; fullName: string; email: string; role: Role; status: 'active' | 'flagged'; subscriptionExpired?: boolean }

const auth = vi.hoisted(() => ({ user: null as MockUser | null, signOut: () => {}, refreshUser: () => {} }))

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => auth,
  useAuthSafe: () => auth,
}))

/**
 * Nút "Trợ lý AI" của khung ứng dụng khi nhóm `assistant` nối máy chủ: có với người dùng thường và vai trò nền tảng; không có với người bị
 * gắn cờ hay công ty không còn gói hiệu lực (quản trị công ty vẫn mở `/goi-cuoc` nhưng máy chủ từ chối trợ lý). Đổi người đăng nhập thì
 * cuộc trò chuyện của người trước không theo sang.
 */
const ANSWER = { timeout: 4000 }

window.matchMedia ??= (query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
})

const person = (id: string, role: Role, extra: Partial<MockUser> = {}): MockUser =>
  ({ id, fullName: 'Nguyễn Văn An', email: `${id.toLowerCase()}@longbinh.vn`, role, status: 'active', ...extra })

function shell() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return (
    <QueryClientProvider client={client}>
      <I18nProvider>
        <MemoryRouter initialEntries={['/chuyen']}>
          <AppAssistant />
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  auth.user = null
})

let media: MatchMediaControl | undefined

afterEach(() => {
  cleanup()
  assistantSession.reset()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  unregisterViewer()
  media?.restore()
  media = undefined
})

test.each([
  ['dispatcher', person('US-0002', 'dispatcher')],
  ['a platform role, even when its flag says expired', person('US-NT-03', 'systemSupporter', { subscriptionExpired: true })],
])('%s gets the "AI assistant" button', (_, user) => {
  auth.user = user
  render(shell())
  expect(screen.getByRole('button', { name: 'Trợ lý AI' })).toBeInTheDocument()
})

test.each([
  ['nobody is signed in', null],
  ['the account is flagged', person('US-0002', 'dispatcher', { status: 'flagged' })],
  ['the company has no active plan (company admin on the billing screen)', person('US-0001', 'companyAdmin', { subscriptionExpired: true })],
])('no button when %s', (_, user) => {
  auth.user = user
  render(shell())
  expect(screen.queryByRole('button', { name: 'Trợ lý AI' })).not.toBeInTheDocument()
})

test('signing in as someone else closes the panel and drops the previous conversation', async () => {
  const { calls } = stubBackend({
    'POST /api/assistant/messages': { body: envelope({ conversationId: 'c-1', reply: 'Chuyến TRIP-2026-0914 đang xếp hàng.', uiActions: [], links: [], handoff: { offered: false, ticketCode: null } }) },
  })
  auth.user = person('US-0002', 'dispatcher')
  const { rerender } = render(shell())
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  const panel = within(await screen.findByRole('dialog', { name: 'Lumo' }, ANSWER))
  await user.type(panel.getByRole('textbox', { name: 'Câu hỏi của bạn' }), 'Chuyến nào đang xếp?{Enter}')
  expect(await panel.findByText('Chuyến TRIP-2026-0914 đang xếp hàng.', {}, ANSWER)).toBeInTheDocument()
  expect((calls[0] as FakeCall).body).toMatchObject({ page: { path: '/chuyen' } })
  expect((calls[0] as FakeCall).body).not.toHaveProperty('guestKey')

  auth.user = person('US-0003', 'companyManager')
  rerender(shell())
  expect(screen.getByRole('button', { name: 'Trợ lý AI' })).toHaveAttribute('aria-expanded', 'false')
  expect(assistantSession.get().entries).toStrictEqual([])

  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  const next = within(await screen.findByRole('dialog', { name: 'Lumo' }, ANSWER))
  expect(next.queryByText('Chuyến TRIP-2026-0914 đang xếp hàng.')).not.toBeInTheDocument()
  await user.type(next.getByRole('textbox', { name: 'Câu hỏi của bạn' }), 'Còn chuyến nào chưa duyệt?{Enter}')
  await next.findByText('Chuyến TRIP-2026-0914 đang xếp hàng.', {}, ANSWER)
  expect((calls[1] as FakeCall).body).not.toHaveProperty('conversationId')
})

/**
 * Màn chào trong ứng dụng không gợi ý câu của trang công khai (giá gói, dùng thử): câu theo vai trò, gửi cho mô hình như câu gõ — không
 * trả câu soạn sẵn của một chủ đề.
 */
test('the app welcome suggests questions for the role and sends them to the model', async () => {
  const { calls } = stubBackend({
    'POST /api/assistant/messages': { body: envelope({ conversationId: 'c-1', reply: 'Có 1 chuyến đang vận chuyển: TRIP-009.', uiActions: [], links: [], handoff: { offered: false, ticketCode: null } }) },
  })
  auth.user = person('US-0002', 'dispatcher')
  render(shell())
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  const panel = within(await screen.findByRole('dialog', { name: 'Lumo' }, ANSWER))
  const starters = panel.getByRole('group', { name: 'Câu hỏi gợi ý' })
  expect(within(starters).getAllByRole('button').map((b) => b.textContent)).toStrictEqual([
    'Màn này dùng để làm gì?',
    'Có chuyến nào đang vận chuyển?',
    'Công ty còn bao nhiêu credit?',
    'Yêu cầu hỗ trợ của tôi tới đâu rồi?',
  ])
  expect(panel.queryByRole('button', { name: 'Giá các gói?' })).not.toBeInTheDocument()

  await user.click(within(starters).getByRole('button', { name: 'Có chuyến nào đang vận chuyển?' }))
  expect(await panel.findByText('Có 1 chuyến đang vận chuyển: TRIP-009.', {}, ANSWER)).toBeInTheDocument()
  expect((calls[0] as FakeCall).body).toMatchObject({ message: 'Có chuyến nào đang vận chuyển?', page: { path: '/chuyen' } })
})

/**
 * Lumo tự mở màn người dùng bảo mở: máy chủ trả `navigate` (và liên kết cùng đích dưới câu trả lời, luôn còn), màn mở đúng một lần khi câu trả
 * lời vừa về và chỉ khi người dùng chưa đi đâu khác. Khung dựng bằng router dữ liệu để đọc URL, đổi màn từ ngoài và dùng `useBlocker`. Câu trả
 * lời của máy chủ giả bị giữ tới `release()` để người dùng còn kịp làm gì đó giữa lúc chờ.
 */
const FLEET = { label: 'Đội xe', to: '/doi-xe' }
const OPENING = 'Mình mở màn Đội xe cho bạn.'

/** Trang đang có dữ liệu chưa lưu: chặn mọi lần rời trang và hỏi bằng hộp "Rời trang khi chưa lưu?" của form chuyến. */
function UnsavedForm() {
  const blocker = useBlocker(() => true)
  return <TripFormLeaveDialog open={blocker.state === 'blocked'} onStay={() => blocker.reset?.()} onLeave={() => blocker.proceed?.()} />
}

type Link = { label: string; to: string }

/** Hỏi một câu và giữ câu trả lời của máy chủ giả tới `release()`; mặc định máy chủ bảo mở màn Đội xe (lệnh `navigate` kèm liên kết cùng đích). */
async function askToOpen(role: Role, at: string, extra?: ReactNode, answer: { links: Link[]; navigate: Link | null } = { links: [FLEET], navigate: FLEET }) {
  stubBackend({
    'POST /api/assistant/messages': {
      body: envelope({ conversationId: 'c-1', reply: OPENING, uiActions: [], ...answer, handoff: { offered: false, ticketCode: null } }),
    },
  })
  const respond = globalThis.fetch
  let release = () => {}
  const held = new Promise<void>((resolve) => { release = resolve })
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    await held
    return respond(...args)
  })
  auth.user = person('US-0002', role)
  const router = createMemoryRouter([{ path: '*', element: <><AppAssistant />{extra}</> }], { initialEntries: [at] })
  const view = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  )
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  const panel = within(await screen.findByRole('dialog', { name: 'Lumo' }, ANSWER))
  await user.type(panel.getByRole('textbox', { name: 'Câu hỏi của bạn' }), 'Mở trang đội xe giúp tôi{Enter}')
  return { user, panel, router, view, release }
}

const pathOf = (router: ReturnType<typeof createMemoryRouter>) => router.state.location.pathname

/** Câu trả lời đã vào cuộc trò chuyện và việc điều hướng (nếu có) đã chạy xong. */
async function settled() {
  await waitFor(() => expect(assistantSession.get().entries.some((entry) => entry.kind === 'ai')).toBe(true), ANSWER)
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
}

test('opens the screen Lumo was told to open, keeps the panel open and the link under the answer', async () => {
  const { panel, router, release } = await askToOpen('dispatcher', '/chuyen')
  release()

  await waitFor(() => expect(pathOf(router)).toBe('/doi-xe'), ANSWER)
  expect(screen.getByRole('dialog', { name: 'Lumo' })).toBeInTheDocument()
  // Liên kết dưới câu trả lời vẫn còn, nhưng giờ người dùng đã ở đó nên nói "đang ở màn này" thay vì một liên kết bấm không ăn.
  expect(await panel.findByText('Bạn đang ở màn Đội xe', {}, ANSWER)).toHaveAttribute('aria-current', 'page')
  expect(panel.queryByRole('link', { name: 'Đội xe' })).not.toBeInTheDocument()
})

test('does not pull the user away after they moved to another screen', async () => {
  const { panel, router, release } = await askToOpen('dispatcher', '/giam-sat')
  await act(() => router.navigate('/chuyen'))
  release()
  await settled()

  expect(pathOf(router)).toBe('/chuyen')
  expect(panel.getByRole('link', { name: 'Đội xe' })).toBeInTheDocument()
})

test('asks before leaving a page with unsaved changes', async () => {
  const { user, router, release } = await askToOpen('dispatcher', '/chuyen', <UnsavedForm />)
  release()

  expect(await screen.findByRole('dialog', { name: 'Rời trang khi chưa lưu?' }, ANSWER)).toBeInTheDocument()
  expect(pathOf(router)).toBe('/chuyen')
  await user.click(screen.getByRole('button', { name: 'Rời trang' }))
  await waitFor(() => expect(pathOf(router)).toBe('/doi-xe'), ANSWER)
  expect(screen.getByRole('dialog', { name: 'Lumo' })).toBeInTheDocument()
})

test('does not leave the Planner while it is being edited; the link stays', async () => {
  registerViewer({
    tripCode: 'TRIP-2026-0914', loadPlanId: 41, selectedPackageCode: null, mode: 'edit', totalSteps: 12, placementIdOf: () => null,
    select: vi.fn(), setCameraPreset: vi.fn(), setStep: vi.fn(), setColorMode: vi.fn(), setLeftTab: vi.fn(),
  })
  const { panel, router, release } = await askToOpen('dispatcher', '/chuyen')
  release()
  await settled()

  expect(pathOf(router)).toBe('/chuyen')
  expect(panel.getByRole('link', { name: 'Đội xe' })).toBeInTheDocument()
})

test('does not open a screen the role cannot open, and shows no link to it', async () => {
  const { panel, router, release } = await askToOpen('warehouse', '/chuyen')
  release()
  await settled()

  expect(pathOf(router)).toBe('/chuyen')
  expect(panel.queryByRole('link', { name: 'Đội xe' })).not.toBeInTheDocument()
})

test('does not open a screen when the panel was closed while Lumo was answering', async () => {
  const { user, router, release } = await askToOpen('dispatcher', '/chuyen')
  await user.click(screen.getByRole('button', { name: 'Đóng trợ lý' }))
  release()
  await settled()

  expect(pathOf(router)).toBe('/chuyen')
})

test('does not open a screen when the panel is gone by the time the reply arrives', async () => {
  const { view, router, release } = await askToOpen('dispatcher', '/chuyen')
  view.unmount()
  release()
  await settled()

  expect(pathOf(router)).toBe('/chuyen')
})

test('closes the sheet on a phone before navigating', async () => {
  media = installMatchMedia({ '(max-width: 767.98px)': true })
  const { router, release } = await askToOpen('dispatcher', '/chuyen')
  release()

  await waitFor(() => expect(pathOf(router)).toBe('/doi-xe'), ANSWER)
  expect(screen.queryByRole('dialog', { name: 'Lumo' })).not.toBeInTheDocument()
  expect(assistantSession.get().open).toBe(false)
})

/**
 * Liên kết tới màn đang mở không còn là nút bấm không ăn: là dòng chữ "Bạn đang ở màn …" (`aria-current="page"`), các liên kết khác vẫn là
 * liên kết; đi sang màn khác thì liên kết quay lại. Liên kết có query hay neo luôn là liên kết thường.
 */
const TRIPS = { label: 'Chuyến hàng', to: '/chuyen' }
const linksOf = (panel: ReturnType<typeof within>) =>
  within(panel.getByRole('group', { name: 'Mở màn liên quan' })).queryAllByRole('link').map((link) => link.textContent)

test('a link to the screen you are on says so instead of being a link, and comes back as a link once you leave', async () => {
  const { panel, router, release } = await askToOpen('dispatcher', '/chuyen', undefined, { links: [TRIPS, FLEET], navigate: null })
  release()
  await settled()

  const here = panel.getByText('Bạn đang ở màn Chuyến hàng')
  expect(here).toHaveAttribute('aria-current', 'page')
  expect(here.closest('a')).toBeNull()
  expect(linksOf(panel)).toStrictEqual(['Đội xe'])
  expect(pathOf(router)).toBe('/chuyen')

  await act(() => router.navigate('/doi-xe'))
  expect(linksOf(panel)).toStrictEqual(['Chuyến hàng'])
  expect(panel.getByText('Bạn đang ở màn Đội xe')).toHaveAttribute('aria-current', 'page')
  expect(panel.queryByText('Bạn đang ở màn Chuyến hàng')).not.toBeInTheDocument()
})

test('a link that carries a query or an anchor stays a link even on the same screen', async () => {
  const query = { label: 'Chuyến đang xếp', to: '/chuyen?trangThai=dang-xep' }
  const anchor = { label: 'Bộ lọc chuyến', to: '/chuyen#loc' }
  const { panel, release } = await askToOpen('dispatcher', '/chuyen', undefined, { links: [query, anchor, TRIPS], navigate: null })
  release()
  await settled()

  expect(linksOf(panel)).toStrictEqual(['Chuyến đang xếp', 'Bộ lọc chuyến'])
  expect(panel.getAllByText(/^Bạn đang ở màn /)).toHaveLength(1)
  expect(panel.getByText('Bạn đang ở màn Chuyến hàng')).toHaveAttribute('aria-current', 'page')
})
