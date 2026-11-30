import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeReply } from '@/test/fake-backend'
import { NO_RATING } from './assistant-feedback'
import { NEW_RUN } from './assistant-proposal'
import { assistantSession } from './assistant-session'
import { AssistantSurfaceContext } from './assistant-surface'
import { AssistantLauncher } from './AssistantLauncher'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['assistant']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'assistant',
}))

/**
 * Hai nút đánh giá dưới mỗi câu trả lời của mô hình có `replyId` (Hữu ích / Chưa tốt, `aria-pressed`): bấm là gửi ngay `POST /api/assistant/feedback` (hay `…/public/feedback`
 * kèm `guestKey` ở trang công khai, không token); "Chưa tốt" mở hàng lý do, chọn lý do thì gửi lại kèm `reason`. Đổi ý được; bấm đúp hay đổi liên tiếp thì mỗi lúc một lời gọi và
 * máy chủ giữ lựa chọn cuối. Lỗi thì nút về như trước kèm một dòng chữ (không toast); 503 `ASSISTANT_LEARNING_UNAVAILABLE` thì ẩn nút cả phiên trang, không báo gì. Câu soạn sẵn, bản
 * tin, câu lỗi, chữ nạp lại và câu không có `replyId` không có nút.
 */
const ANSWER = { timeout: 4000 }
const PANEL = { timeout: 10_000 }
const GROUP = { name: 'Đánh giá câu trả lời' }
const UP = { name: 'Câu trả lời hữu ích' }
const DOWN = { name: 'Câu trả lời chưa tốt' }
const FAILED = 'Chưa gửi được đánh giá'
const GUEST_QUESTION = 'Gói Pro hơn gói Basic ở điểm nào?'
const APP_QUESTION = 'Công ty mình có 12 xe thì nên chọn gói nào?'

window.matchMedia ??= (query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
})

type Surface = 'public' | 'app'
type Ids = { readonly conversationId: string; readonly replyId?: string | null }

const OK: FakeReply = { body: envelope(null) }
const refused = (status: number, code?: string): FakeReply => ({ status, body: { success: false, ...(code === undefined ? {} : { code }), message: 'NullPointerException at Learning.java:12' } })

type Options = {
  /** Mã hội thoại và mã câu trả lời của từng lượt hỏi (lượt sau hơn thì dùng lại phần tử cuối). Mặc định `c_1` / `r_1`. */
  replies?: readonly Ids[]
  /** Phản hồi của máy chủ cho từng lời đánh giá, theo thứ tự (hết thì 200). */
  feedback?: readonly FakeReply[]
  /** Giữ mọi lời đánh giá tới `release()`. */
  hold?: boolean
  /** Lời đánh giá đầu tiên: mất mạng (`fetch` ném `TypeError`). */
  offline?: boolean
}

function serve({ replies = [{ conversationId: 'c_1', replyId: 'r_1' }], feedback = [], hold = false, offline = false }: Options = {}) {
  let turn = 0
  let next = 0
  let inFlight = 0
  let peak = 0
  let release = () => {}
  const gate = new Promise<void>((resolve) => { release = resolve })
  const headers: Record<string, string>[] = []
  /** Lời đánh giá đã **bắt đầu** gửi (kể cả khi còn bị giữ): đường dẫn và nội dung. */
  const started: { path: string; body: unknown }[] = []
  const answer = () => {
    const ids = replies[Math.min(turn, replies.length - 1)]
    turn += 1
    return { body: envelope({ ...ids, reply: `Câu trả lời số ${turn} của Lumo.`, uiActions: [], links: [], handoff: { offered: false, ticketCode: null } }) }
  }
  const verdict = () => feedback[next++] ?? OK
  stubBackend({
    'POST /api/assistant/messages': answer,
    'POST /api/assistant/public/messages': answer,
    'POST /api/assistant/feedback': verdict,
    'POST /api/assistant/public/feedback': verdict,
  })
  const respond = globalThis.fetch
  vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
    const { pathname } = new URL(String(args[0]))
    if (!pathname.endsWith('/feedback')) return respond(...args)
    started.push({ path: pathname, body: JSON.parse(String(args[1]?.body)) })
    inFlight += 1
    peak = Math.max(peak, inFlight)
    headers.push({ ...(args[1]?.headers as Record<string, string>) })
    try {
      if (hold) await gate
      if (offline && started.length === 1) throw new TypeError('Failed to fetch')
      return await respond(...args)
    } finally {
      inFlight -= 1
    }
  })
  const ratings = () => [...started]
  return { ratings, release, peak: () => peak, headers: () => headers }
}

async function openAssistant(surface: Surface) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrap = (children: ReactNode) => (surface === 'app' ? <AssistantSurfaceContext value="app">{children}</AssistantSurfaceContext> : children)
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/gioi-thieu']}>{wrap(<AssistantLauncher />)}</MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: surface === 'app' ? 'Trợ lý AI' : 'Hỏi Lumo' }))
  const panel = within(await screen.findByRole('dialog', { name: 'Lumo' }, PANEL))
  const question = surface === 'app' ? APP_QUESTION : GUEST_QUESTION
  const ask = async (n: number) => {
    await user.type(panel.getByRole('textbox', { name: 'Câu hỏi của bạn' }), `${question}{Enter}`)
    await panel.findByText(`Câu trả lời số ${n} của Lumo.`, {}, ANSWER)
  }
  /** Nhóm nút đánh giá của câu trả lời thứ `n` (từ 1). */
  const rating = (n: number) => within(panel.getAllByRole('group', GROUP)[n - 1] as HTMLElement)
  return { user, panel, ask, rating }
}

/** Để mọi lời hứa đang chờ chạy hết. */
const quiet = () => act(() => new Promise((resolve) => setTimeout(resolve, 40)))

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  cleanup()
  assistantSession.reset()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('an answer of the model with an id gets two unpressed buttons inside its bubble, and the other kinds of line get none', async () => {
  serve()
  const { ask, panel, rating } = await openAssistant('app')

  await ask(1)

  const group = rating(1)
  expect(group.getByRole('button', UP)).toHaveAttribute('aria-pressed', 'false')
  expect(group.getByRole('button', DOWN)).toHaveAttribute('aria-pressed', 'false')
  expect(panel.getAllByRole('group', GROUP)[0]?.closest('[data-entry="lumo"]')).toBe(panel.getByText('Câu trả lời số 1 của Lumo.').closest('[data-entry="lumo"]'))
  expect(panel.queryByRole('group', { name: 'Vì sao chưa tốt?' })).toBeNull()
})

test('an answer without an id (an older server), a prepared answer, small talk, a briefing, an error and restored text have no buttons', async () => {
  serve({ replies: [{ conversationId: 'c_1' }] })
  const { ask, panel } = await openAssistant('app')
  await ask(1)
  const handoff = { offered: false, ticketCode: null }

  act(() => assistantSession.append(
    { kind: 'smallTalk', smallTalk: 'THANKS' },
    { kind: 'fallback' },
    { kind: 'briefing', generatedAt: '2026-11-30T01:15:00Z', bullets: ['Có 3 chuyến đang xếp hàng.'], links: [] },
    { kind: 'error' },
    { kind: 'previous' },
    { kind: 'restored', role: 'assistant', text: 'Chữ cũ của Lumo.' },
    { kind: 'ai', text: 'Câu của máy chủ không có mã.', links: [], handoff, uiActions: [], preparedAt: '2026-11-30T03:00:00.000Z', proposal: null, run: NEW_RUN, replyId: null, conversationId: 'c_1', rating: NO_RATING },
  ))

  expect(panel.getByText('Câu của máy chủ không có mã.')).toBeInTheDocument()
  expect(panel.getByText('Chữ cũ của Lumo.')).toBeInTheDocument()
  expect(panel.queryAllByRole('group', GROUP)).toHaveLength(0)
  expect(panel.queryAllByRole('button', UP)).toHaveLength(0)
})

test('the buttons are under every answer with an id, not only the last: each rates its own', async () => {
  const { ratings } = serve({ replies: [{ conversationId: 'c_1', replyId: 'r_1' }, { conversationId: 'c_1', replyId: 'r_2' }] })
  const { user, ask, rating } = await openAssistant('app')
  await ask(1)
  await ask(2)

  await user.click(rating(1).getByRole('button', UP))
  await user.click(rating(2).getByRole('button', DOWN))

  await waitFor(() => expect(ratings()).toHaveLength(2), ANSWER)
  expect(ratings()).toStrictEqual([
    { path: '/api/assistant/feedback', body: { conversationId: 'c_1', replyId: 'r_1', rating: 'UP' } },
    { path: '/api/assistant/feedback', body: { conversationId: 'c_1', replyId: 'r_2', rating: 'DOWN' } },
  ])
  expect(rating(1).getByRole('button', UP)).toHaveAttribute('aria-pressed', 'true')
  expect(rating(2).getByRole('button', DOWN)).toHaveAttribute('aria-pressed', 'true')
})

test('"Hữu ích" sends UP at once with the token of the signed-in person and shows pressed', async () => {
  const { ratings, headers } = serve()
  const { user, ask, rating } = await openAssistant('app')
  await ask(1)

  await user.click(rating(1).getByRole('button', UP))

  expect(rating(1).getByRole('button', UP)).toHaveAttribute('aria-pressed', 'true')
  expect(rating(1).getByRole('button', DOWN)).toHaveAttribute('aria-pressed', 'false')
  await waitFor(() => expect(ratings()).toHaveLength(1), ANSWER)
  expect(ratings()).toStrictEqual([{ path: '/api/assistant/feedback', body: { conversationId: 'c_1', replyId: 'r_1', rating: 'UP' } }])
  expect(headers()[0]?.Authorization).toBe('Bearer token-1')
  expect(screen.queryByText(FAILED)).toBeNull()
})

test('"Chưa tốt" sends DOWN at once and opens the reasons; a reason sends again with it; the user may change the reason and then change their mind', async () => {
  const { ratings } = serve()
  const { user, panel, ask, rating } = await openAssistant('app')
  await ask(1)

  await user.click(rating(1).getByRole('button', DOWN))
  const reasons = within(panel.getByRole('group', { name: 'Vì sao chưa tốt?' }))
  expect(reasons.getAllByRole('button').map((button) => button.textContent)).toStrictEqual(['Sai', 'Thiếu thông tin', 'Khó hiểu', 'Khác'])
  expect(reasons.getAllByRole('button').map((button) => button.getAttribute('aria-pressed'))).toStrictEqual(['false', 'false', 'false', 'false'])
  await waitFor(() => expect(ratings()).toHaveLength(1), ANSWER)

  await user.click(reasons.getByRole('button', { name: 'Thiếu thông tin' }))
  expect(reasons.getByRole('button', { name: 'Thiếu thông tin' })).toHaveAttribute('aria-pressed', 'true')
  await waitFor(() => expect(ratings()).toHaveLength(2), ANSWER)

  await user.click(reasons.getByRole('button', { name: 'Khó hiểu' }))
  expect(reasons.getByRole('button', { name: 'Thiếu thông tin' })).toHaveAttribute('aria-pressed', 'false')
  await waitFor(() => expect(ratings()).toHaveLength(3), ANSWER)

  await user.click(rating(1).getByRole('button', UP))
  expect(panel.queryByRole('group', { name: 'Vì sao chưa tốt?' })).toBeNull()
  await waitFor(() => expect(ratings()).toHaveLength(4), ANSWER)

  const bodies = ratings().map(({ body }) => body)
  expect(bodies).toStrictEqual([
    { conversationId: 'c_1', replyId: 'r_1', rating: 'DOWN' },
    { conversationId: 'c_1', replyId: 'r_1', rating: 'DOWN', reason: 'MISSING' },
    { conversationId: 'c_1', replyId: 'r_1', rating: 'DOWN', reason: 'UNCLEAR' },
    { conversationId: 'c_1', replyId: 'r_1', rating: 'UP' },
  ])
})

test('pressing "Chưa tốt" again while it is chosen keeps the reason and sends nothing', async () => {
  const { ratings } = serve()
  const { user, panel, ask, rating } = await openAssistant('app')
  await ask(1)
  await user.click(rating(1).getByRole('button', DOWN))
  await user.click(panel.getByRole('button', { name: 'Sai' }))
  await waitFor(() => expect(ratings()).toHaveLength(2), ANSWER)

  await user.click(rating(1).getByRole('button', DOWN))
  await quiet()

  expect(panel.getByRole('button', { name: 'Sai' })).toHaveAttribute('aria-pressed', 'true')
  expect(ratings()).toHaveLength(2)
})

test('a double click sends once', async () => {
  const { ratings } = serve()
  const { user, ask, rating } = await openAssistant('app')
  await ask(1)

  await user.dblClick(rating(1).getByRole('button', UP))
  await quiet()

  expect(ratings()).toHaveLength(1)
  expect(rating(1).getByRole('button', UP)).toHaveAttribute('aria-pressed', 'true')
})

test('quick changes of mind while the first send is on: one call at a time, in order, and the server ends with the last choice', async () => {
  const { ratings, release, peak } = serve({ hold: true })
  const { user, panel, ask, rating } = await openAssistant('app')
  await ask(1)

  await user.click(rating(1).getByRole('button', UP))
  await user.click(rating(1).getByRole('button', DOWN))
  await user.click(panel.getByRole('button', { name: 'Sai' }))
  expect(rating(1).getByRole('button', DOWN)).toHaveAttribute('aria-pressed', 'true')
  expect(ratings()).toHaveLength(1)

  release()
  await waitFor(() => expect(ratings()).toHaveLength(2), ANSWER)
  await quiet()

  expect(ratings().map(({ body }) => body)).toStrictEqual([
    { conversationId: 'c_1', replyId: 'r_1', rating: 'UP' },
    { conversationId: 'c_1', replyId: 'r_1', rating: 'DOWN', reason: 'WRONG' },
  ])
  expect(peak()).toBe(1)
})

test('changing back to what is already being sent ends with that one call: the server holds the last choice', async () => {
  const { ratings, release } = serve({ hold: true })
  const { user, ask, rating } = await openAssistant('app')
  await ask(1)

  await user.click(rating(1).getByRole('button', UP))
  await user.click(rating(1).getByRole('button', DOWN))
  await user.click(rating(1).getByRole('button', UP))
  release()
  await quiet()

  expect(ratings().map(({ body }) => body)).toStrictEqual([{ conversationId: 'c_1', replyId: 'r_1', rating: 'UP' }])
  expect(rating(1).getByRole('button', UP)).toHaveAttribute('aria-pressed', 'true')
  expect(rating(1).getByRole('button', DOWN)).toHaveAttribute('aria-pressed', 'false')
})

test('a refusal puts the button back to what the server holds, with one short line and no toast; the next try clears the line', async () => {
  const { ratings } = serve({ feedback: [OK, refused(500)] })
  const { user, panel, ask, rating } = await openAssistant('app')
  await ask(1)
  await user.click(rating(1).getByRole('button', UP))
  await waitFor(() => expect(ratings()).toHaveLength(1), ANSWER)

  await user.click(rating(1).getByRole('button', DOWN))

  expect(await screen.findByText(FAILED, {}, ANSWER)).toBeInTheDocument()
  expect(rating(1).getByRole('button', UP)).toHaveAttribute('aria-pressed', 'true')
  expect(rating(1).getByRole('button', DOWN)).toHaveAttribute('aria-pressed', 'false')
  expect(panel.queryByRole('group', { name: 'Vì sao chưa tốt?' })).toBeNull()
  expect(screen.getByText(FAILED).closest('[role="status"]')).not.toBeNull()
  expect(screen.queryByText(/NullPointer/)).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()

  await user.click(rating(1).getByRole('button', DOWN))

  await waitFor(() => expect(screen.queryByText(FAILED)).toBeNull(), ANSWER)
  expect(rating(1).getByRole('button', DOWN)).toHaveAttribute('aria-pressed', 'true')
})

test('losing the network on the first send leaves both buttons unpressed with the line', async () => {
  serve({ offline: true })
  const { user, ask, rating } = await openAssistant('app')
  await ask(1)

  await user.click(rating(1).getByRole('button', UP))

  expect(await screen.findByText(FAILED, {}, ANSWER)).toBeInTheDocument()
  expect(rating(1).getByRole('button', UP)).toHaveAttribute('aria-pressed', 'false')
  expect(rating(1).getByRole('button', DOWN)).toHaveAttribute('aria-pressed', 'false')
})

test('503 "learning unavailable" hides every button for the rest of the page session, says nothing, and puts the focus back in the conversation', async () => {
  const { ratings } = serve({ replies: [{ conversationId: 'c_1', replyId: 'r_1' }, { conversationId: 'c_1', replyId: 'r_2' }], feedback: [refused(503, 'ASSISTANT_LEARNING_UNAVAILABLE')] })
  const { user, panel, ask, rating } = await openAssistant('app')
  await ask(1)
  await ask(2)

  await user.click(rating(2).getByRole('button', UP))

  await waitFor(() => expect(panel.queryAllByRole('group', GROUP)).toHaveLength(0), ANSWER)
  expect(panel.queryAllByRole('button', UP)).toHaveLength(0)
  expect(screen.queryByText(FAILED)).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(panel.getByRole('log')).toHaveFocus()
  expect(ratings()).toHaveLength(1)

  await ask(3)
  expect(panel.queryAllByRole('group', GROUP)).toHaveLength(0)
})

test('503 with another code, or a 404, is a plain failure: the line and the button back, not hidden', async () => {
  const { ratings } = serve({ feedback: [refused(503, 'SERVICE_UNAVAILABLE'), refused(404, 'RESOURCE_NOT_FOUND')] })
  const { user, ask, rating } = await openAssistant('app')
  await ask(1)

  await user.click(rating(1).getByRole('button', UP))
  expect(await screen.findByText(FAILED, {}, ANSWER)).toBeInTheDocument()
  await user.click(rating(1).getByRole('button', UP))
  await waitFor(() => expect(ratings()).toHaveLength(2), ANSWER)

  expect(await screen.findByText(FAILED, {}, ANSWER)).toBeInTheDocument()
  expect(rating(1).getByRole('button', UP)).toHaveAttribute('aria-pressed', 'false')
})

test('on a public page it goes to the public endpoint with the guest key, and without a token', async () => {
  const { ratings, headers } = serve()
  const { user, ask, rating } = await openAssistant('public')
  await ask(1)

  await user.click(rating(1).getByRole('button', DOWN))
  await waitFor(() => expect(ratings()).toHaveLength(1), ANSWER)
  await user.click(screen.getByRole('button', { name: 'Khác' }))
  await waitFor(() => expect(ratings()).toHaveLength(2), ANSWER)

  const guestKey = assistantSession.guestKey()
  expect(ratings()).toStrictEqual([
    { path: '/api/assistant/public/feedback', body: { conversationId: 'c_1', replyId: 'r_1', rating: 'DOWN', guestKey } },
    { path: '/api/assistant/public/feedback', body: { conversationId: 'c_1', replyId: 'r_1', rating: 'DOWN', reason: 'OTHER', guestKey } },
  ])
  expect(headers().map((sent) => Object.keys(sent).map((name) => name.toLowerCase()))).toStrictEqual([
    ['accept', 'content-type'],
    ['accept', 'content-type'],
  ])
})

test('the rating goes to the conversation the answer belonged to when it arrived, not the one the chat is in now', async () => {
  const { ratings } = serve({ replies: [{ conversationId: 'c_1', replyId: 'r_1' }, { conversationId: 'c_2', replyId: 'r_2' }] })
  const { user, ask, rating } = await openAssistant('app')
  await ask(1)
  await ask(2)
  expect(assistantSession.conversationId('app')).toBe('c_2')

  await user.click(rating(1).getByRole('button', UP))
  await waitFor(() => expect(ratings()).toHaveLength(1), ANSWER)
  await user.click(rating(2).getByRole('button', UP))
  await waitFor(() => expect(ratings()).toHaveLength(2), ANSWER)

  expect(ratings().map(({ body }) => body)).toStrictEqual([
    { conversationId: 'c_1', replyId: 'r_1', rating: 'UP' },
    { conversationId: 'c_2', replyId: 'r_2', rating: 'UP' },
  ])
})

test('"Bắt đầu lại" while a send is on: the rest of the queue is dropped, nothing goes to the old answer afterwards', async () => {
  const { ratings, release } = serve({ hold: true })
  const { user, panel, ask, rating } = await openAssistant('app')
  await ask(1)
  await user.click(rating(1).getByRole('button', UP))
  await user.click(rating(1).getByRole('button', DOWN))

  await user.click(panel.getByRole('button', { name: 'Bắt đầu lại' }))
  release()
  await quiet()

  expect(ratings().map(({ body }) => body)).toStrictEqual([{ conversationId: 'c_1', replyId: 'r_1', rating: 'UP' }])
  expect(panel.queryAllByRole('group', GROUP)).toHaveLength(0)
})

test('the person who rated signing out or changing while a send is on: nothing more is sent in their name, and the button goes back', async () => {
  assistantSession.setSignedIn('["US-0002","an@longbinh.vn"]')
  const { ratings, release } = serve({ hold: true })
  const { user, ask, rating } = await openAssistant('app')
  await ask(1)
  await user.click(rating(1).getByRole('button', UP))
  await user.click(rating(1).getByRole('button', DOWN))

  act(() => assistantSession.setSignedIn('["US-0003","binh@congty-khac.vn"]'))
  release()

  expect(await screen.findByText(FAILED, {}, ANSWER)).toBeInTheDocument()
  expect(ratings().map(({ body }) => body)).toStrictEqual([{ conversationId: 'c_1', replyId: 'r_1', rating: 'UP' }])
  expect(rating(1).getByRole('button', UP)).toHaveAttribute('aria-pressed', 'true')
  expect(rating(1).getByRole('button', DOWN)).toHaveAttribute('aria-pressed', 'false')
})

test('closing and opening the chat in between keeps what was chosen, and the send goes on', async () => {
  const { ratings, release } = serve({ hold: true })
  const { user, panel, ask, rating } = await openAssistant('app')
  await ask(1)
  await user.click(rating(1).getByRole('button', DOWN))

  await user.click(panel.getByRole('button', { name: 'Đóng trợ lý' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Lumo' })).toBeNull(), ANSWER)
  release()
  await quiet()
  await user.click(screen.getByRole('button', { name: 'Trợ lý AI' }))
  const reopened = within(await screen.findByRole('dialog', { name: 'Lumo' }, PANEL))

  expect(ratings()).toHaveLength(1)
  expect(reopened.getByRole('button', DOWN)).toHaveAttribute('aria-pressed', 'true')
  expect(reopened.getByRole('group', { name: 'Vì sao chưa tốt?' })).toBeInTheDocument()
})
