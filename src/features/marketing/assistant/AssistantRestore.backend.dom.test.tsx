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
import { assistantSession, CONVERSATION_STORAGE } from './assistant-session'
import { AssistantSignedIn } from './AssistantSignedIn'
import { signedInKey } from './signed-in-key'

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
 * Giữ cuộc trò chuyện qua một lần tải trang. Mã hội thoại của bề mặt `app` nằm ở `sessionStorage` (`loadmaster.lumo.hoi-thoai`) cùng khoá của người (`signedInKey`);
 * tải lại trang, đúng người, thì khi khung chat dựng lên app đọc `GET /api/assistant/conversations/{mã}` và đặt chữ cũ lên đầu cuộc trò chuyện — chỉ chữ (cùng
 * thành phần chữ với câu trả lời thường, không liên kết, thẻ, lệnh mở màn), dưới một dòng nhỏ "Cuộc trò chuyện trước". 404 thì bắt đầu mới, không báo lỗi.
 * "Bắt đầu lại", đăng xuất, đổi người thì khoá mất. Trang tải lại ở đây là: đặt khoá vào `sessionStorage` trước khi dựng cây.
 */
const ANSWER = { timeout: 4000 }
const PANEL = { timeout: 10_000 }
const OLD_ID = 'c_old12345'
const HISTORY_PATH = `/api/assistant/conversations/${OLD_ID}`
const PREVIOUS = 'Cuộc trò chuyện trước'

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

const person = (id: string, email = `${id.toLowerCase()}@longbinh.vn`): MockUser => ({ id, fullName: 'Nguyễn Văn An', email, role: 'dispatcher', status: 'active' })
const PERSON = person('US-0002')

const HISTORY = {
  conversationId: OLD_ID,
  messages: [
    { role: 'user', content: 'Chuyến nào đang chạy?', createdAt: '2026-11-30T03:00:00Z' },
    { role: 'assistant', content: 'Hiện có 2 chuyến đang chạy:\n- TRIP-2026-1101 đi Bình Dương\n- TRIP-2026-1102 đi Thủ Đức', createdAt: '2026-11-30T03:00:04Z' },
  ],
}

afterEach(() => {
  cleanup()
  assistantSession.reset()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

beforeEach(() => {
  auth.user = null
  sessionStorage.clear()
})

/** Trang vừa tải lại: khoá đã có ở `sessionStorage` của người đó (hay của người khác), chưa có gì trong bộ nhớ. */
const savedFor = (who: MockUser, id = OLD_ID) => sessionStorage.setItem(CONVERSATION_STORAGE, JSON.stringify({ person: signedInKey(who), id }))

type Options = {
  /** Phản hồi của máy chủ cho `GET` lịch sử. */
  history?: FakeReply
  /** Giữ lời gọi lịch sử tới `releaseHistory()`. */
  holdHistory?: boolean
}

async function reload({ history = { body: envelope(HISTORY) }, holdHistory = false }: Options = {}) {
  const { calls } = stubBackend({
    [`GET ${HISTORY_PATH}`]: history,
    'POST /api/assistant/messages': {
      body: envelope({
        conversationId: OLD_ID, reply: 'Có 1 chuyến chờ xếp.', uiActions: [], links: [], handoff: { offered: false, ticketCode: null },
      }),
    },
  })
  let releaseHistory = () => {}
  const held = new Promise<void>((resolve) => { releaseHistory = resolve })
  const respond = globalThis.fetch
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    if (holdHistory && new URL(String(args[0])).pathname === HISTORY_PATH) await held
    return respond(...args)
  })
  auth.user = PERSON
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
  return {
    user, calls, releaseHistory,
    open: async () => {
      await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
      return screen.findByRole('dialog', { name: 'Lumo' }, PANEL)
    },
  }
}

const sentBodies = (calls: readonly { method: string; path: string; body: unknown }[]) =>
  calls.filter((call) => call.method === 'POST' && call.path === '/api/assistant/messages').map((call) => call.body as Record<string, unknown>)
const historyCalls = (calls: readonly { method: string; path: string }[]) => calls.filter((call) => call.method === 'GET' && call.path.startsWith('/api/assistant/conversations/'))
const type = (user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, text: string) =>
  user.type(within(dialog).getByRole('textbox', { name: 'Câu hỏi của bạn' }), `${text}{Enter}`)

test('after a reload the old text of the person is back: a small line, what they asked, what Lumo answered — and nothing else', async () => {
  savedFor(PERSON)
  const { open, calls } = await reload()

  const dialog = await open()

  const log = within(await within(dialog).findByRole('log'))
  expect(await log.findByText(PREVIOUS, {}, ANSWER)).toBeInTheDocument()
  expect(log.getByText('Chuyến nào đang chạy?')).toBeInTheDocument()
  expect(log.getByText('Hiện có 2 chuyến đang chạy:')).toBeInTheDocument()
  // Chữ vẽ bằng cùng thành phần với câu trả lời thường: gạch đầu dòng thành danh sách
  expect(log.getAllByRole('listitem').map((item) => item.textContent)).toStrictEqual(['TRIP-2026-1101 đi Bình Dương', 'TRIP-2026-1102 đi Thủ Đức'])
  // Không liên kết, không thẻ, không nút nào của câu trả lời
  expect(log.queryByRole('link')).not.toBeInTheDocument()
  expect(log.queryByRole('button')).not.toBeInTheDocument()
  expect(log.queryByRole('group')).not.toBeInTheDocument()
  expect(historyCalls(calls)).toHaveLength(1)
})

test('the small line comes first, then the lines in the order the server sent them', async () => {
  savedFor(PERSON)
  const { open } = await reload()
  const dialog = await open()

  await within(dialog).findByText(PREVIOUS, {}, ANSWER)

  const text = screen.getByRole('log').textContent ?? ''
  expect(text.indexOf(PREVIOUS)).toBeLessThan(text.indexOf('Chuyến nào đang chạy?'))
  expect(text.indexOf('Chuyến nào đang chạy?')).toBeLessThan(text.indexOf('Hiện có 2 chuyến đang chạy:'))
})

test('the next question goes on in the same conversation, and the answer comes below the old text', async () => {
  savedFor(PERSON)
  const { open, user, calls } = await reload()
  const dialog = await open()
  await within(dialog).findByText(PREVIOUS, {}, ANSWER)

  await type(user, dialog, 'Còn chuyến nào chờ xếp?')

  await within(dialog).findByText('Có 1 chuyến chờ xếp.', {}, ANSWER)
  expect(sentBodies(calls)).toStrictEqual([expect.objectContaining({ conversationId: OLD_ID, message: 'Còn chuyến nào chờ xếp?' })])
  const text = screen.getByRole('log').textContent ?? ''
  expect(text.indexOf('Hiện có 2 chuyến đang chạy:')).toBeLessThan(text.indexOf('Còn chuyến nào chờ xếp?'))
  expect(text.indexOf('Còn chuyến nào chờ xếp?')).toBeLessThan(text.indexOf('Có 1 chuyến chờ xếp.'))
})

test('the history still loading when the user sends: the old text lands above the new question, which keeps its place and is not overwritten', async () => {
  savedFor(PERSON)
  const { open, user, calls, releaseHistory } = await reload({ holdHistory: true })
  const dialog = await open()

  await type(user, dialog, 'Còn chuyến nào chờ xếp?')
  await within(dialog).findByText('Có 1 chuyến chờ xếp.', {}, ANSWER)
  expect(within(dialog).queryByText(PREVIOUS)).not.toBeInTheDocument()
  releaseHistory()

  await within(dialog).findByText(PREVIOUS, {}, ANSWER)
  const text = screen.getByRole('log').textContent ?? ''
  const order = ['Chuyến nào đang chạy?', 'Hiện có 2 chuyến đang chạy:', 'Còn chuyến nào chờ xếp?', 'Có 1 chuyến chờ xếp.'].map((line) => text.indexOf(line))
  expect(order.every((index) => index >= 0)).toBe(true)
  expect(order).toStrictEqual([...order].sort((a, b) => a - b))
  expect(text.indexOf(PREVIOUS)).toBeLessThan(order[0] ?? 0)
  expect(within(screen.getByRole('log')).getAllByText('Còn chuyến nào chờ xếp?')).toHaveLength(1)
  expect(sentBodies(calls)).toStrictEqual([expect.objectContaining({ conversationId: OLD_ID })])
})

test('the history served after the new turn was already answered carries that turn too: it is not on screen twice', async () => {
  savedFor(PERSON)
  const served = {
    ...HISTORY,
    messages: [
      ...HISTORY.messages,
      { role: 'user', content: 'Còn chuyến nào chờ xếp?', createdAt: '2026-11-30T03:05:00Z' },
      { role: 'assistant', content: 'Có 1 chuyến chờ xếp.', createdAt: '2026-11-30T03:05:03Z' },
    ],
  }
  const { open, user, releaseHistory } = await reload({ holdHistory: true, history: { body: envelope(served) } })
  const dialog = await open()
  await type(user, dialog, 'Còn chuyến nào chờ xếp?')
  await within(dialog).findByText('Có 1 chuyến chờ xếp.', {}, ANSWER)

  releaseHistory()

  await within(dialog).findByText(PREVIOUS, {}, ANSWER)
  const log = within(screen.getByRole('log'))
  expect(log.getAllByText('Còn chuyến nào chờ xếp?')).toHaveLength(1)
  expect(log.getAllByText('Có 1 chuyến chờ xếp.')).toHaveLength(1)
  // Chữ cũ thật vẫn đứng trên đầu, trên lượt mới
  const text = screen.getByRole('log').textContent ?? ''
  expect(text.indexOf('Hiện có 2 chuyến đang chạy:')).toBeLessThan(text.indexOf('Còn chuyến nào chờ xếp?'))
})

test.each([
  ['404 without a code', { status: 404, body: { success: false, message: 'Not found' } }],
  ['404 RESOURCE_NOT_FOUND', { status: 404, body: { success: false, code: 'RESOURCE_NOT_FOUND', message: 'Not found' } }],
])('%s: a new conversation starts without a word of error, the key is gone and the next question has no conversation id', async (_name, history) => {
  savedFor(PERSON)
  const { open, user, calls } = await reload({ history })
  const dialog = await open()
  await waitFor(() => expect(historyCalls(calls)).toHaveLength(1), ANSWER)
  await waitFor(() => expect(sessionStorage.getItem(CONVERSATION_STORAGE)).toBeNull(), ANSWER)

  expect(within(dialog).queryByText(PREVIOUS)).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(within(screen.getByRole('log')).queryByText(/Chưa trả lời được|không tìm thấy|Not found/i)).not.toBeInTheDocument()
  await type(user, dialog, 'Còn chuyến nào chờ xếp?')
  await within(dialog).findByText('Có 1 chuyến chờ xếp.', {}, ANSWER)
  expect(sentBodies(calls)[0]).not.toHaveProperty('conversationId')
})

test('a history that cannot be read (500) shows nothing and says nothing, and the conversation still goes on with its id', async () => {
  savedFor(PERSON)
  const { open, user, calls } = await reload({ history: { status: 500, body: { success: false, message: 'NullPointerException' } } })
  const dialog = await open()
  await waitFor(() => expect(historyCalls(calls)).toHaveLength(1), ANSWER)

  await type(user, dialog, 'Còn chuyến nào chờ xếp?')

  await within(dialog).findByText('Có 1 chuyến chờ xếp.', {}, ANSWER)
  expect(within(dialog).queryByText(PREVIOUS)).not.toBeInTheDocument()
  expect(screen.queryByText(/NullPointer/)).not.toBeInTheDocument()
  expect(sentBodies(calls)).toStrictEqual([expect.objectContaining({ conversationId: OLD_ID })])
})

test('a key of another person: nothing is asked of the server, nothing is shown, and the old key is gone', async () => {
  savedFor(person('US-0003', 'binh@congty-khac.vn'))
  const { open, user, calls } = await reload()
  const dialog = await open()

  await type(user, dialog, 'Còn chuyến nào chờ xếp?')

  await within(dialog).findByText('Có 1 chuyến chờ xếp.', {}, ANSWER)
  expect(historyCalls(calls)).toStrictEqual([])
  expect(within(dialog).queryByText(PREVIOUS)).not.toBeInTheDocument()
  expect(sentBodies(calls)[0]).not.toHaveProperty('conversationId')
})

test('the same user id with another email is another person', async () => {
  savedFor(person('US-0002', 'binh.tran@congty-khac.vn'))
  const { open, calls } = await reload()

  await open()

  await act(() => new Promise((resolve) => setTimeout(resolve, 40)))
  expect(historyCalls(calls)).toStrictEqual([])
})

test('no saved conversation: nothing is asked of the server and the welcome screen stays', async () => {
  const { open, calls } = await reload()

  const dialog = await open()

  await act(() => new Promise((resolve) => setTimeout(resolve, 40)))
  expect(historyCalls(calls)).toStrictEqual([])
  expect(within(dialog).getByText(/Chào bạn, mình là Lumo/)).toBeInTheDocument()
})

test('opening the chat again does not read the history again, and the old text is not put twice', async () => {
  savedFor(PERSON)
  const { open, user, calls } = await reload()
  const dialog = await open()
  await within(dialog).findByText(PREVIOUS, {}, ANSWER)

  await user.click(screen.getByRole('button', { name: 'Đóng trợ lý' }))
  const again = await open()

  expect(historyCalls(calls)).toHaveLength(1)
  expect(within(again).getAllByText(PREVIOUS)).toHaveLength(1)
  expect(within(again).getAllByText('Chuyến nào đang chạy?')).toHaveLength(1)
})

test('"Bắt đầu lại" clears the old text and the key: a reload after it brings nothing back', async () => {
  savedFor(PERSON)
  const { open, user } = await reload()
  const dialog = await open()
  await within(dialog).findByText(PREVIOUS, {}, ANSWER)

  await user.click(screen.getByRole('button', { name: 'Bắt đầu lại' }))

  expect(within(dialog).queryByText(PREVIOUS)).not.toBeInTheDocument()
  expect(within(dialog).queryByText('Chuyến nào đang chạy?')).not.toBeInTheDocument()
  expect(sessionStorage.getItem(CONVERSATION_STORAGE)).toBeNull()
  expect(assistantSession.conversationId('app')).toBeNull()
})

test('text that comes back after "Bắt đầu lại" is dropped, not put into the new conversation', async () => {
  savedFor(PERSON)
  const { open, user, releaseHistory } = await reload({ holdHistory: true })
  const dialog = await open()
  await type(user, dialog, 'Còn chuyến nào chờ xếp?')
  await within(dialog).findByText('Có 1 chuyến chờ xếp.', {}, ANSWER)

  await user.click(screen.getByRole('button', { name: 'Bắt đầu lại' }))
  releaseHistory()
  await act(() => new Promise((resolve) => setTimeout(resolve, 40)))

  expect(within(dialog).queryByText(PREVIOUS)).not.toBeInTheDocument()
  expect(within(dialog).queryByText('Chuyến nào đang chạy?')).not.toBeInTheDocument()
  expect(assistantSession.get().entries).toStrictEqual([])
})

test('a new conversation of this page load is the one a reload finds: its id is kept with the person at the first answer', async () => {
  const { open, user } = await reload()
  const dialog = await open()

  await type(user, dialog, 'Còn chuyến nào chờ xếp?')
  await within(dialog).findByText('Có 1 chuyến chờ xếp.', {}, ANSWER)

  expect(JSON.parse(sessionStorage.getItem(CONVERSATION_STORAGE) ?? 'null')).toStrictEqual({ person: signedInKey(PERSON), id: OLD_ID })
})

test.each([
  ['signing out', null],
  ['another person signing in', person('US-0009')],
])('%s takes the key with it', async (_name, next) => {
  savedFor(PERSON)
  const { open } = await reload()
  const dialog = await open()
  await within(dialog).findByText(PREVIOUS, {}, ANSWER)

  signInAs(next)

  expect(sessionStorage.getItem(CONVERSATION_STORAGE)).toBeNull()
})
