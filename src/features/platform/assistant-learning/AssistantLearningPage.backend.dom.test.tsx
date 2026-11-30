import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeCall, type FakeReply, type FakeRoutes } from '@/test/fake-backend'
import { signedInAs } from '@/test/signed-in'
import { AssistantLearningPage } from './AssistantLearningPage'
import type { KnowledgeItemDto, LearningSignalsDto } from './assistant-learning-dto'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['assistant']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'assistant',
}))

/**
 * Màn Lumo học `/nen-tang/lumo-hoc` nối máy chủ giả: số liệu 14 ngày, câu yếu, ba tab kiến thức, và các thao tác sửa · hỏi thử · duyệt · bỏ · gỡ ·
 * soạn nháp · chép ca eval. Trạng thái của "máy chủ" nằm trong `knowledge` / `signals` và đổi theo lệnh ghi, như máy chủ thật.
 */
const BASE = '/api/assistant/learning'

const item = (extra: Partial<KnowledgeItemDto> = {}): KnowledgeItemDto => ({
  id: 1,
  status: 'DRAFT',
  audience: 'PUBLIC',
  title: 'Giá gói Pro',
  body: 'Gói Pro 3.500.000 đ mỗi tháng.\nDùng thử 14 ngày.',
  evalQuestion: 'Gói Pro giá bao nhiêu?',
  evalExpect: 'Nói 3.500.000 đ',
  sourceCount: 3,
  createdAt: '2026-11-28T03:00:00Z',
  decidedAt: null,
  updatedAt: '2026-11-29T03:00:00.123456Z',
  ...extra,
})

const SIGNALS: LearningSignalsDto = {
  days: 14, turns: 120, up: 30, down: 6, failures: 3, handoffs: 2, cardsConfirmed: 9, cardsDismissed: 4,
  weak: [
    { question: 'Gói Pro giá bao nhiêu?', reply: 'Mình chưa rõ giá.', kind: 'DOWN', reason: 'WRONG', at: '2026-11-29T10:00:00+07:00', channel: 'PUBLIC' },
    { question: 'Chuyến của tôi đâu rồi?', reply: null, kind: 'HANDOFF', reason: null, at: '2026-11-29T09:00:00+07:00', channel: 'APP' },
  ],
}

let signals: LearningSignalsDto
let knowledge: KnowledgeItemDto[]
let client: QueryClient

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
  signals = SIGNALS
  knowledge = [
    item({ id: 1 }),
    item({ id: 2, audience: 'APP', title: 'Duyệt phương án', body: 'Bấm Duyệt ở màn Planner.', evalQuestion: null, evalExpect: null, sourceCount: 0, updatedAt: '2026-11-29T02:00:00Z' }),
    item({ id: 3, status: 'APPROVED', title: 'Giờ làm việc', body: 'Từ 8:00 đến 17:00.', evalQuestion: 'Mấy giờ làm việc?', evalExpect: null, decidedAt: '2026-11-28T05:00:00Z', updatedAt: '2026-11-28T02:00:00Z' }),
    item({ id: 4, status: 'RETIRED', title: 'Giá cũ', body: 'Gói Pro 3.000.000 đ.', evalQuestion: null, evalExpect: null, updatedAt: '2026-11-20T02:00:00Z' }),
    item({ id: 5, status: 'REJECTED', title: 'Câu lạc đề', body: 'Không liên quan.', evalQuestion: null, evalExpect: null, updatedAt: '2026-11-19T02:00:00Z' }),
  ]
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const refused = (status: number, code: string): FakeReply => ({ status, body: { success: false, code, message: 'thô' } })

/** Máy chủ giả có trạng thái; `extra` đè hay thêm đường (lệnh ghi của từng test). */
function serve(extra: FakeRoutes = {}) {
  return stubBackend({
    [`GET ${BASE}/signals`]: () => ({ body: envelope(signals) }),
    // Như máy chủ: lọc theo `status`, mới đổi nhất trước, tối đa 200 mục mỗi lần đọc
    [`GET ${BASE}/knowledge`]: (call) => ({
      body: envelope(
        knowledge
          .filter((entry) => call.query.status === undefined || entry.status === call.query.status)
          .toSorted((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
          .slice(0, 200),
      ),
    }),
    ...extra,
  })
}

const writes = (calls: readonly FakeCall[]) => calls.filter((call) => call.method !== 'GET').map(({ method, path, body }) => ({ method, path, body }))
/** Số lần tải danh sách: mỗi lần tải đọc bốn trạng thái, đếm theo lần đọc trạng thái Nháp. */
const listReads = (calls: readonly FakeCall[]) => calls.filter((call) => call.method === 'GET' && call.path === `${BASE}/knowledge` && call.query.status === 'DRAFT').length

/** Giữ một lệnh gọi lại tới khi test thả ra, và đếm có bao nhiêu lần gọi tới nơi. */
function holdRequests(pathPart: string) {
  const original = globalThis.fetch
  const started: string[] = []
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
    if (!input.includes(pathPart)) return original(input, init)
    started.push(input)
    return gate.then(() => original(input, init))
  })
  return { started, release: () => release() }
}

function renderPage() {
  signedInAs('systemSupporter')
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <I18nProvider>
      <AuthProvider>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/nen-tang/lumo-hoc']}><AssistantLearningPage /></MemoryRouter>
        </QueryClientProvider>
      </AuthProvider>
    </I18nProvider>,
  )
  return userEvent.setup()
}

const card = (title: string) => {
  const found = screen.getAllByRole('article').find((article) => within(article).queryByRole('heading', { name: title }) !== null)
  if (found === undefined) throw new Error(`Không có thẻ ${title}`)
  return found
}

const tab = (name: string) => screen.getByRole('tab', { name: new RegExp(`^${name}`) })

test('shows the 14-day figures, the weak answers (APP rows have no reply) and the draft tab with the counts of the three tabs', async () => {
  serve()
  renderPage()

  const kpi = (name: string) => screen.getByRole('group', { name })
  expect(await screen.findByRole('heading', { name: 'Số liệu 14 ngày gần nhất' })).toBeInTheDocument()
  expect(kpi('Lượt hỏi')).toHaveTextContent('120')
  expect(kpi('Chấm hữu ích')).toHaveTextContent('30')
  expect(kpi('Chấm chưa tốt')).toHaveTextContent('6')
  expect(kpi('Lumo không trả lời được')).toHaveTextContent('3')
  expect(kpi('Chuyển cho nhân viên')).toHaveTextContent('2')
  expect(kpi('Thẻ đã xác nhận')).toHaveTextContent('9')
  expect(kpi('Thẻ đã bỏ qua')).toHaveTextContent('4')
  expect(screen.getByText(/đã che email và số điện thoại/)).toBeInTheDocument()

  const weak = screen.getByRole('region', { name: 'Câu yếu gần nhất' })
  const rows = within(weak).getAllByRole('listitem')
  expect(rows).toHaveLength(2)
  expect(rows[0]).toHaveTextContent('Chấm chưa tốt')
  expect(rows[0]).toHaveTextContent('Lý do: Sai')
  expect(rows[0]).toHaveTextContent('Trang công khai')
  expect(rows[0]).toHaveTextContent('Câu hỏi: Gói Pro giá bao nhiêu?')
  expect(rows[0]).toHaveTextContent('Lumo trả lời: Mình chưa rõ giá.')
  expect(rows[1]).toHaveTextContent('Chuyển cho nhân viên')
  expect(rows[1]).toHaveTextContent('Trong ứng dụng')
  expect(rows[1]).toHaveTextContent('Câu hỏi: Chuyến của tôi đâu rồi?')
  expect(rows[1]).not.toHaveTextContent('Lumo trả lời')

  // Ba tab: 2 nháp · 1 đã duyệt · 2 đã gỡ (một đã gỡ, một đã bỏ); mở ở Nháp
  expect(tab('Nháp')).toHaveTextContent('2')
  expect(tab('Đã duyệt')).toHaveTextContent('1')
  expect(tab('Đã gỡ')).toHaveTextContent('2')
  expect(tab('Nháp')).toHaveAttribute('aria-selected', 'true')
  expect(screen.getAllByRole('article').map((article) => within(article).getByRole('heading').textContent)).toStrictEqual(['Giá gói Pro', 'Duyệt phương án'])
})

test('every entry shows its status, audience and sources; buttons depend on the status', async () => {
  serve()
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  const draft = card('Giá gói Pro')
  expect(draft).toHaveTextContent('Nháp')
  expect(draft).toHaveTextContent('Khách ở trang công khai')
  expect(draft).toHaveTextContent('Từ 3 câu yếu')
  expect(draft).toHaveTextContent('Câu hỏi kiểm tra')
  expect(draft).toHaveTextContent('Gói Pro giá bao nhiêu?')
  expect(within(draft).getAllByRole('button').map((button) => button.textContent)).toStrictEqual(['Sửa', 'Hỏi thử', 'Duyệt', 'Bỏ'])
  expect(card('Duyệt phương án')).toHaveTextContent('Người dùng trong ứng dụng')
  expect(card('Duyệt phương án')).not.toHaveTextContent('Từ 0')

  await user.click(tab('Đã duyệt'))
  expect(within(card('Giờ làm việc')).getAllByRole('button').map((button) => button.textContent)).toStrictEqual(['Sửa', 'Hỏi thử', 'Gỡ'])

  await user.click(tab('Đã gỡ'))
  expect(screen.getAllByRole('article').map((article) => within(article).getByRole('heading').textContent)).toStrictEqual(['Giá cũ', 'Câu lạc đề'])
  expect(card('Giá cũ')).toHaveTextContent('Đã gỡ')
  expect(card('Câu lạc đề')).toHaveTextContent('Đã bỏ')
  expect(within(card('Giá cũ')).getAllByRole('button').map((button) => button.textContent)).toStrictEqual(['Sửa'])
})

test('text from the server is plain text: no HTML, no Markdown link, no clickable address', async () => {
  const hostile = '<b>Giá</b> [bấm vào đây](https://evil.test) <img src=x onerror=alert(1)>'
  signals = { ...SIGNALS, weak: [{ question: hostile, reply: `**đậm** ${hostile}`, kind: 'DOWN', reason: null, at: '2026-11-29T10:00:00+07:00', channel: 'PUBLIC' }] }
  knowledge = [item({ id: 1, title: hostile, body: `${hostile}\nhttps://evil.test/x`, evalQuestion: hostile, evalExpect: hostile })]
  serve()
  renderPage()
  await screen.findByRole('article')

  expect(screen.getByRole('heading', { name: hostile })).toBeInTheDocument()
  expect(document.body.querySelectorAll('b, img, a, script')).toHaveLength(0)
  const weak = screen.getByRole('region', { name: 'Câu yếu gần nhất' })
  expect(weak).toHaveTextContent(`**đậm** ${hostile}`)
})

test('approving asks first: the dialog shows the audience, the full title and the full body, and nothing is sent until the confirm', async () => {
  const { calls } = serve({
    [`POST ${BASE}/knowledge/1/approve`]: () => {
      knowledge = knowledge.map((entry) => (entry.id === 1 ? { ...entry, status: 'APPROVED', updatedAt: '2026-11-30T01:00:00Z' } : entry))
      return { body: envelope(knowledge[0]) }
    },
  })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Duyệt' }))
  const dialog = await screen.findByRole('dialog', { name: 'Duyệt mục này cho Lumo?' })
  expect(dialog).toHaveTextContent('Đối tượng')
  expect(dialog).toHaveTextContent('Khách ở trang công khai')
  expect(dialog).toHaveTextContent('Giá gói Pro')
  expect(dialog).toHaveTextContent('Gói Pro 3.500.000 đ mỗi tháng.')
  expect(dialog).toHaveTextContent('Dùng thử 14 ngày.')
  expect(writes(calls)).toStrictEqual([])

  await user.click(within(dialog).getByRole('button', { name: 'Duyệt' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  // `updatedAt` đi y nguyên, không đổi dạng
  expect(writes(calls)).toStrictEqual([{ method: 'POST', path: `${BASE}/knowledge/1/approve`, body: { updatedAt: '2026-11-29T03:00:00.123456Z' } }])
  expect(await screen.findByText('Đã duyệt "Giá gói Pro". Từ giờ Lumo dùng mục này để trả lời.')).toBeInTheDocument()
  expect(tab('Đã duyệt')).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByRole('heading', { name: 'Giá gói Pro' })).toBeInTheDocument()
})

test('cancelling the approval sends nothing', async () => {
  const { calls } = serve()
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Duyệt' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Huỷ' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(writes(calls)).toStrictEqual([])
})

test('pressing Approve twice quickly sends one approval', async () => {
  const { calls } = serve({ [`POST ${BASE}/knowledge/1/approve`]: { body: envelope(item({ status: 'APPROVED' })) } })
  const hold = holdRequests('/approve')
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Duyệt' }))
  const confirm = within(await screen.findByRole('dialog')).getByRole('button', { name: 'Duyệt' })
  await user.dblClick(confirm)
  await waitFor(() => expect(hold.started).toHaveLength(1))
  expect(confirm).toBeDisabled()
  hold.release()

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(writes(calls)).toHaveLength(1)
})

test('the approval is for the version on screen: a reload behind the dialog changes neither its text nor the updatedAt that is sent', async () => {
  const { calls } = serve({ [`POST ${BASE}/knowledge/1/approve`]: { body: envelope(item({ status: 'APPROVED' })) } })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Duyệt' }))
  const dialog = await screen.findByRole('dialog')

  // Người khác sửa mục sau lưng; danh sách tải lại trong lúc hộp thoại còn mở
  knowledge = knowledge.map((entry) => (entry.id === 1 ? { ...entry, body: 'Nội dung đã bị sửa.', updatedAt: '2026-11-30T00:00:00Z' } : entry))
  await act(async () => { await client.invalidateQueries({ queryKey: ['assistant', 'learning', 'knowledge'] }) })

  expect(dialog).toHaveTextContent('Gói Pro 3.500.000 đ mỗi tháng.')
  expect(dialog).not.toHaveTextContent('Nội dung đã bị sửa.')
  await user.click(within(dialog).getByRole('button', { name: 'Duyệt' }))

  await waitFor(() => expect(writes(calls)).toHaveLength(1))
  expect(writes(calls)[0]?.body).toStrictEqual({ updatedAt: '2026-11-29T03:00:00.123456Z' })
})

test('the server says the content changed (409): the dialog closes, the list reloads and the reviewer is told to read it again', async () => {
  const { calls } = serve({ [`POST ${BASE}/knowledge/1/approve`]: refused(409, 'ASSISTANT_KNOWLEDGE_STATE') })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  expect(listReads(calls)).toBe(1)

  knowledge = knowledge.map((entry) => (entry.id === 1 ? { ...entry, body: 'Gói Pro 3.800.000 đ mỗi tháng.', updatedAt: '2026-11-30T00:00:00Z' } : entry))
  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Duyệt' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Duyệt' }))

  expect(await screen.findByText('Nội dung vừa đổi, hãy đọc lại rồi duyệt')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await waitFor(() => expect(listReads(calls)).toBe(2))
  expect(await screen.findByText('Gói Pro 3.800.000 đ mỗi tháng.')).toBeInTheDocument()
})

test.each([
  ['the approved part is full', 409, 'ASSISTANT_KNOWLEDGE_FULL', 'Phần kiến thức đã duyệt của đối tượng này đã đầy (quá nhiều mục hoặc quá dài). Gỡ bớt mục khác hoặc rút gọn rồi duyệt lại.'],
  ['the body still asks for a person to write it', 400, 'INVALID_INPUT', 'Máy chủ không nhận nội dung này để duyệt.'],
] as const)('a refused approval stays in the dialog with its reason: %s', async (_name, status, code, text) => {
  serve({ [`POST ${BASE}/knowledge/1/approve`]: refused(status, code) })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Duyệt' }))
  const dialog = await screen.findByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: 'Duyệt' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent(text)
  // Không nêu số: ngưỡng của máy chủ có thể đổi
  expect(within(dialog).getByRole('alert').textContent).not.toMatch(/\d/)
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

test('discarding a draft needs no confirm', async () => {
  const { calls } = serve({
    [`POST ${BASE}/knowledge/2/reject`]: () => {
      knowledge = knowledge.map((entry) => (entry.id === 2 ? { ...entry, status: 'REJECTED' } : entry))
      return { body: envelope(knowledge[1]) }
    },
  })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await user.click(within(card('Duyệt phương án')).getByRole('button', { name: 'Bỏ' }))

  expect(await screen.findByText('Đã bỏ nháp "Duyệt phương án".')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(writes(calls)).toStrictEqual([{ method: 'POST', path: `${BASE}/knowledge/2/reject`, body: undefined }])
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Duyệt phương án' })).not.toBeInTheDocument())
})

test('removing an approved entry asks first', async () => {
  const { calls } = serve({
    [`POST ${BASE}/knowledge/3/retire`]: () => {
      knowledge = knowledge.map((entry) => (entry.id === 3 ? { ...entry, status: 'RETIRED' } : entry))
      return { body: envelope(knowledge[2]) }
    },
  })
  const user = renderPage()
  await user.click(await screen.findByRole('tab', { name: /^Đã duyệt/ }))

  await user.click(within(card('Giờ làm việc')).getByRole('button', { name: 'Gỡ' }))
  const dialog = await screen.findByRole('dialog', { name: 'Gỡ mục này khỏi Lumo?' })
  expect(dialog).toHaveTextContent('Giờ làm việc')
  expect(writes(calls)).toStrictEqual([])
  await user.click(within(dialog).getByRole('button', { name: 'Gỡ' }))

  expect(await screen.findByText('Đã gỡ "Giờ làm việc" khỏi Lumo.')).toBeInTheDocument()
  expect(writes(calls)).toStrictEqual([{ method: 'POST', path: `${BASE}/knowledge/3/retire`, body: undefined }])
  expect(tab('Đã gỡ')).toHaveAttribute('aria-selected', 'true')
})

test('editing an approved entry: validates the form, says it goes back to Draft, and sends the updatedAt of the version that was opened', async () => {
  const { calls } = serve({
    [`PUT ${BASE}/knowledge/3`]: (call) => {
      const sent = call.body as { title: string; body: string }
      knowledge = knowledge.map((entry) => (entry.id === 3 ? { ...entry, status: 'DRAFT', title: sent.title, body: sent.body, updatedAt: '2026-11-30T02:00:00Z' } : entry))
      return { body: envelope(knowledge[2]) }
    },
  })
  const user = renderPage()
  await user.click(await screen.findByRole('tab', { name: /^Đã duyệt/ }))

  await user.click(within(card('Giờ làm việc')).getByRole('button', { name: 'Sửa' }))
  const dialog = await screen.findByRole('dialog', { name: 'Sửa mục kiến thức' })
  expect(dialog).toHaveTextContent('Lưu thì mục này về Nháp')
  const title = within(dialog).getByRole('textbox', { name: /Tiêu đề/ })
  expect(title).toHaveValue('Giờ làm việc')

  await user.clear(title)
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
  expect(await within(dialog).findByText('Nhập tiêu đề.')).toBeInTheDocument()
  expect(writes(calls)).toStrictEqual([])

  await user.type(title, 'Giờ làm việc mới')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(writes(calls)).toStrictEqual([{
    method: 'PUT',
    path: `${BASE}/knowledge/3`,
    body: { audience: 'PUBLIC', title: 'Giờ làm việc mới', body: 'Từ 8:00 đến 17:00.', evalQuestion: 'Mấy giờ làm việc?', updatedAt: '2026-11-28T02:00:00Z' },
  }])
  expect(await screen.findByText(/Đã lưu "Giờ làm việc mới" và đưa về Nháp/)).toBeInTheDocument()
  expect(tab('Nháp')).toHaveAttribute('aria-selected', 'true')
  expect(await screen.findByRole('heading', { name: 'Giờ làm việc mới' })).toBeInTheDocument()
})

test('the entry changed while it was being edited (409): the editor stays open with what was typed, says so, reloads the list and cannot save the old version', async () => {
  const { calls } = serve({ [`PUT ${BASE}/knowledge/1`]: refused(409, 'ASSISTANT_KNOWLEDGE_STATE') })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  expect(listReads(calls)).toBe(1)

  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Sửa' }))
  const dialog = await screen.findByRole('dialog', { name: 'Sửa mục kiến thức' })
  const body = within(dialog).getByRole('textbox', { name: /Nội dung/ })
  await user.clear(body)
  await user.type(body, 'Gói Pro 3.900.000 đ mỗi tháng.')
  knowledge = knowledge.map((entry) => (entry.id === 1 ? { ...entry, body: 'Người khác vừa sửa.', updatedAt: '2026-11-30T00:00:00Z' } : entry))
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Nội dung vừa đổi nên chưa lưu được')
  expect(screen.getByRole('dialog', { name: 'Sửa mục kiến thức' })).toBeInTheDocument()
  expect(body).toHaveValue('Gói Pro 3.900.000 đ mỗi tháng.')
  expect(within(dialog).getByRole('textbox', { name: /Tiêu đề/ })).toHaveValue('Giá gói Pro')
  await waitFor(() => expect(listReads(calls)).toBe(2))
  // Bản đang mở đã cũ: không gửi lại lần hai với cùng updatedAt
  expect(within(dialog).getByRole('button', { name: 'Lưu' })).toBeDisabled()
  expect(writes(calls)).toHaveLength(1)
})

test('a failed save keeps the editor open with the reason and can be saved again', async () => {
  let failing = true
  const { calls } = serve({
    [`PUT ${BASE}/knowledge/1`]: () => (failing ? { status: 500, body: { success: false, message: 'boom' } } : { body: envelope(item()) }),
  })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Sửa' }))
  const dialog = await screen.findByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Máy chủ gặp lỗi. Thử lại sau.')

  failing = false
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(writes(calls)).toHaveLength(2)
})

test('adding an entry sends the audience, title and body (eval fields only when filled) and lands in Draft', async () => {
  const { calls } = serve({ [`POST ${BASE}/knowledge`]: { body: envelope(item({ id: 9 })) } })
  const user = renderPage()
  await user.click(await screen.findByRole('button', { name: 'Thêm mục' }))
  const dialog = await screen.findByRole('dialog', { name: 'Thêm mục kiến thức' })

  await user.click(within(dialog).getByRole('radio', { name: 'Người dùng trong ứng dụng' }))
  await user.type(within(dialog).getByRole('textbox', { name: /Tiêu đề/ }), 'Xuất báo cáo')
  await user.type(within(dialog).getByRole('textbox', { name: /Nội dung/ }), 'Quản lý công ty xuất báo cáo ở màn Tổng quan.')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(writes(calls)).toStrictEqual([{
    method: 'POST',
    path: `${BASE}/knowledge`,
    body: { audience: 'APP', title: 'Xuất báo cáo', body: 'Quản lý công ty xuất báo cáo ở màn Tổng quan.' },
  }])
  expect(await screen.findByText('Đã lưu "Xuất báo cáo" vào Nháp.')).toBeInTheDocument()
})

test('Try it asks one question and shows the reply as plain text; the question is limited to 500 characters', async () => {
  const reply = 'Gói Pro **3.500.000 đ** [xem](https://evil.test) <b>mỗi tháng</b>'
  const { calls } = serve({ [`POST ${BASE}/knowledge/1/try`]: { body: envelope({ reply }) } })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Hỏi thử' }))
  const dialog = await screen.findByRole('dialog', { name: 'Hỏi thử với mục này' })
  await user.click(within(dialog).getByRole('button', { name: 'Hỏi thử' }))
  expect(await within(dialog).findByText('Nhập câu hỏi.')).toBeInTheDocument()
  expect(writes(calls)).toStrictEqual([])

  const question = within(dialog).getByRole('textbox', { name: 'Câu hỏi' })
  await user.click(question)
  await user.paste('x'.repeat(501))
  await user.click(within(dialog).getByRole('button', { name: 'Hỏi thử' }))
  expect(await within(dialog).findByText('Câu hỏi tối đa 500 ký tự.')).toBeInTheDocument()
  expect(writes(calls)).toStrictEqual([])

  await user.clear(question)
  await user.type(question, 'Gói Pro giá bao nhiêu?')
  await user.click(within(dialog).getByRole('button', { name: 'Hỏi thử' }))

  const answer = await within(dialog).findByRole('region', { name: 'Lumo trả lời' })
  expect(answer).toHaveTextContent(reply)
  expect(dialog.querySelectorAll('a, b')).toHaveLength(0)
  expect(writes(calls)).toStrictEqual([{ method: 'POST', path: `${BASE}/knowledge/1/try`, body: { question: 'Gói Pro giá bao nhiêu?' } }])
})

test('Try it waits for the model once: the button is off while it answers and a quick second press sends no second question', async () => {
  serve({ [`POST ${BASE}/knowledge/1/try`]: { body: envelope({ reply: 'Xong.' }) } })
  const hold = holdRequests('/try')
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Hỏi thử' }))
  const dialog = await screen.findByRole('dialog')
  await user.type(within(dialog).getByRole('textbox', { name: 'Câu hỏi' }), 'Gói Pro giá bao nhiêu?')

  await user.dblClick(within(dialog).getByRole('button', { name: 'Hỏi thử' }))
  await waitFor(() => expect(within(dialog).getByRole('button', { name: /Hỏi thử/ })).toBeDisabled())
  expect(within(dialog).getByText('Lumo đang trả lời, có thể mất hơn một phút.')).toBeInTheDocument()
  expect(hold.started).toHaveLength(1)
  // Lúc này nút và ô câu hỏi đều không nhận thêm lượt
  await user.click(within(dialog).getByRole('button', { name: /Hỏi thử/ }))
  expect(hold.started).toHaveLength(1)

  hold.release()
  expect(await within(dialog).findByText('Xong.')).toBeInTheDocument()
  expect(hold.started).toHaveLength(1)
})

test('trying a removed entry is not offered', async () => {
  serve()
  const user = renderPage()
  await user.click(await screen.findByRole('tab', { name: /^Đã gỡ/ }))
  expect(screen.queryByRole('button', { name: 'Hỏi thử' })).not.toBeInTheDocument()
})

test('drafting from weak answers: one request for 14 days, the button is off while the model works, a double press sends once, then Draft shows the new drafts', async () => {
  const { calls } = serve({
    [`POST ${BASE}/drafts`]: () => {
      knowledge = [item({ id: 11, title: 'Nháp mới một' }), item({ id: 12, title: 'Nháp mới hai' }), ...knowledge]
      return { body: envelope({ created: knowledge.slice(0, 2) }) }
    },
  })
  const hold = holdRequests('/drafts')
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  await user.click(tab('Đã duyệt'))

  const button = screen.getByRole('button', { name: 'Lumo soạn nháp từ câu yếu' })
  await user.dblClick(button)

  await waitFor(() => expect(hold.started).toHaveLength(1))
  expect(button).toBeDisabled()
  expect(button).toHaveAttribute('aria-busy', 'true')
  expect(screen.getByText('Lumo đang soạn nháp từ câu yếu, có thể mất hơn một phút.')).toBeInTheDocument()
  expect(hold.started).toHaveLength(1)
  // Bấm thêm khi đang chạy cũng không gửi lần hai
  await user.click(button)
  expect(hold.started).toHaveLength(1)

  hold.release()
  expect(await screen.findByText('Lumo đã soạn 2 nháp mới trong tab Nháp. Đọc và sửa trước khi duyệt.')).toBeInTheDocument()
  expect(writes(calls)).toStrictEqual([{ method: 'POST', path: `${BASE}/drafts`, body: { days: 14 } }])
  expect(tab('Nháp')).toHaveAttribute('aria-selected', 'true')
  expect(await screen.findByRole('heading', { name: 'Nháp mới một' })).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Lumo soạn nháp từ câu yếu' })).toBeEnabled())
  expect(hold.started).toHaveLength(1)
})

test('drafting that fails says why, does not retry by itself and gives the button back', async () => {
  const { calls } = serve({ [`POST ${BASE}/drafts`]: refused(503, 'ASSISTANT_UNAVAILABLE') })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await user.click(screen.getByRole('button', { name: 'Lumo soạn nháp từ câu yếu' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Chưa soạn được nháp: Trợ lý AI tạm thời không trả lời được. Thử lại sau ít phút.')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Lumo soạn nháp từ câu yếu' })).toBeEnabled())
  expect(writes(calls)).toHaveLength(1)
})

test('drafting that makes nothing says so', async () => {
  serve({ [`POST ${BASE}/drafts`]: { body: envelope({ created: [] }) } })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await user.click(screen.getByRole('button', { name: 'Lumo soạn nháp từ câu yếu' }))

  expect(await screen.findByText('Chưa có nháp mới: Lumo không thấy câu yếu nào cần soạn thêm trong 14 ngày gần nhất.')).toBeInTheDocument()
})

test('Copy eval cases puts the JSON of the server on the clipboard', async () => {
  const cases = [{ question: 'Gói Pro giá bao nhiêu?', expect: 'Nói 3.500.000 đ', audience: 'PUBLIC', title: 'Giá gói Pro' }]
  serve({ [`GET ${BASE}/eval-cases`]: { body: envelope(cases) } })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await user.click(screen.getByRole('button', { name: 'Chép ca eval' }))

  expect(await screen.findByText('Đã chép 1 ca kiểm tra vào bộ nhớ tạm.')).toBeInTheDocument()
  expect(JSON.parse(await navigator.clipboard.readText())).toStrictEqual(cases)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('when the clipboard refuses, the JSON is shown in a read-only text area to copy by hand', async () => {
  const cases = [{ question: 'Gói Pro giá bao nhiêu?', expect: 'Nói 3.500.000 đ', audience: 'PUBLIC', title: 'Giá gói Pro' }]
  serve({ [`GET ${BASE}/eval-cases`]: { body: envelope(cases) } })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new DOMException('denied', 'NotAllowedError'))

  await user.click(screen.getByRole('button', { name: 'Chép ca eval' }))

  const dialog = await screen.findByRole('dialog', { name: 'Chép ca kiểm tra bằng tay' })
  const area = within(dialog).getByRole('textbox', { name: 'JSON ca kiểm tra' })
  expect(area).toHaveAttribute('readonly')
  expect(JSON.parse((area as HTMLTextAreaElement).value)).toStrictEqual(cases)
  expect(screen.queryByText(/Đã chép/)).not.toBeInTheDocument()
})

test('with no eval case there is nothing to copy and the screen says so', async () => {
  serve({ [`GET ${BASE}/eval-cases`]: { body: envelope([]) } })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  const write = vi.spyOn(navigator.clipboard, 'writeText')

  await user.click(screen.getByRole('button', { name: 'Chép ca eval' }))

  expect(await screen.findByText('Chưa có mục đã duyệt nào kèm câu hỏi kiểm tra để chép.')).toBeInTheDocument()
  expect(write).not.toHaveBeenCalled()
})

test('without the learning tables (503 ASSISTANT_LEARNING_UNAVAILABLE) the screen says so once and offers no action', async () => {
  const { calls } = stubBackend({
    [`GET ${BASE}/signals`]: refused(503, 'ASSISTANT_LEARNING_UNAVAILABLE'),
    [`GET ${BASE}/knowledge`]: refused(503, 'ASSISTANT_LEARNING_UNAVAILABLE'),
  })
  renderPage()

  expect(await screen.findByText('Chưa bật phần học (chưa chạy V63)')).toBeInTheDocument()
  expect(screen.getByText(/Chạy bản cập nhật cơ sở dữ liệu V63/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Lumo soạn nháp từ câu yếu' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Chép ca eval' })).not.toBeInTheDocument()
  expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  // Danh sách đọc bốn trạng thái, số liệu một lần
  expect(calls.map((call) => call.path).toSorted()).toStrictEqual([...Array.from({ length: 4 }, () => `${BASE}/knowledge`), `${BASE}/signals`])
})

test('an error on one part does not hide the other, and can be retried', async () => {
  let failing = true
  serve({ [`GET ${BASE}/signals`]: () => (failing ? { status: 500, body: { success: false, message: 'boom' } } : { body: envelope(signals) }) })
  const user = renderPage()

  expect(await screen.findByText('Chưa tải được dữ liệu Lumo học')).toBeInTheDocument()
  expect(screen.getByText('Máy chủ gặp lỗi. Thử lại sau.')).toBeInTheDocument()
  expect(await screen.findByRole('tab', { name: /^Nháp/ })).toBeInTheDocument()

  failing = false
  await user.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByRole('group', { name: 'Lượt hỏi' })).toHaveTextContent('120')
})

test('empty lists are sentences: no weak answers, and an empty tab', async () => {
  signals = { ...SIGNALS, weak: [] }
  knowledge = []
  serve()
  renderPage()

  expect(await screen.findByText('Chưa có câu yếu nào trong 14 ngày gần nhất.')).toBeInTheDocument()
  expect(await screen.findByText('Chưa có nháp nào.')).toBeInTheDocument()
})

/** Hai lần bấm trong cùng một nhịp, trước khi màn kịp tắt nút: chỉ cờ đặt ngay trong lần bấm (`useSingleFlight`) chặn được lượt thứ hai. */
const clickTwiceAtOnce = (button: HTMLElement) => act(() => { button.click(); button.click() })

test('two clicks on Approve in the same instant still send one approval', async () => {
  serve({ [`POST ${BASE}/knowledge/1/approve`]: { body: envelope(item({ status: 'APPROVED' })) } })
  const hold = holdRequests('/approve')
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Duyệt' }))
  const confirm = within(await screen.findByRole('dialog')).getByRole('button', { name: 'Duyệt' })

  await clickTwiceAtOnce(confirm)

  await waitFor(() => expect(hold.started).toHaveLength(1))
  hold.release()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(hold.started).toHaveLength(1)
})

test('two clicks on drafting in the same instant still send one request to the model', async () => {
  serve({ [`POST ${BASE}/drafts`]: { body: envelope({ created: [] }) } })
  const hold = holdRequests('/drafts')
  renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await clickTwiceAtOnce(screen.getByRole('button', { name: 'Lumo soạn nháp từ câu yếu' }))

  await waitFor(() => expect(hold.started).toHaveLength(1))
  hold.release()
  expect(await screen.findByText(/Chưa có nháp mới/)).toBeInTheDocument()
  expect(hold.started).toHaveLength(1)
})

/** Chữ của phần tử đang giữ focus: rỗng khi focus rơi về body. */
const focusedText = () => (document.activeElement === document.body ? '' : document.activeElement?.textContent ?? '')

/** Radix trả focus về nút đã mở hộp thoại sau một nhịp (`setTimeout` 0): đợi qua nhịp đó rồi mới kiểm focus. */
const afterFocusReturn = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 50)) })

const CAPPED = 'Chỉ liệt kê 200 mục mới nhất; mục cũ hơn không hiện ở đây.'

test('an approved entry older than 200 newer entries of other statuses is still listed and can be removed; a list cut at 200 says so', async () => {
  const newer = Array.from({ length: 201 }, (_, index) => item({
    id: 100 + index,
    status: 'REJECTED',
    title: `Câu lạc đề ${index}`,
    evalQuestion: null,
    evalExpect: null,
    updatedAt: new Date(Date.UTC(2026, 10, 25, 0, 0, index)).toISOString(),
  }))
  knowledge = [
    ...newer,
    item({ id: 3, status: 'APPROVED', title: 'Giờ làm việc', body: 'Từ 8:00 đến 17:00.', evalQuestion: null, evalExpect: null, updatedAt: '2026-10-01T02:00:00Z' }),
  ]
  const { calls } = serve({
    [`POST ${BASE}/knowledge/3/retire`]: () => {
      knowledge = knowledge.map((entry) => (entry.id === 3 ? { ...entry, status: 'RETIRED', updatedAt: '2026-11-30T03:00:00Z' } : entry))
      return { body: envelope(knowledge.find((entry) => entry.id === 3)) }
    },
  })
  const user = renderPage()
  await user.click(await screen.findByRole('tab', { name: /^Đã duyệt/ }))

  // Một lần đọc chung bị cắt ở 200 mục mới nhất sẽ làm rơi mục đã duyệt cũ này khỏi danh sách, tab và số đếm
  expect(tab('Đã duyệt')).toHaveTextContent('1')
  expect(screen.getByText('Giờ làm việc')).toBeInTheDocument()
  expect(screen.queryByText(CAPPED)).not.toBeInTheDocument()

  await user.click(within(card('Giờ làm việc')).getByRole('button', { name: 'Gỡ' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Gỡ' }))

  expect(await screen.findByText('Đã gỡ "Giờ làm việc" khỏi Lumo.')).toBeInTheDocument()
  expect(writes(calls)).toStrictEqual([{ method: 'POST', path: `${BASE}/knowledge/3/retire`, body: undefined }])
  // Tab Đã gỡ: 200 mục mới nhất của hai danh sách (mục vừa gỡ đứng đầu) và câu nói rằng chỉ có chừng đó
  expect(await screen.findByText(CAPPED)).toBeInTheDocument()
  expect(tab('Đã gỡ')).toHaveTextContent('200')
  expect(screen.getByText('Giờ làm việc')).toBeInTheDocument()
})

test('a list under 200 entries says nothing about a limit', async () => {
  serve()
  renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  expect(screen.queryByText(/Chỉ liệt kê/)).not.toBeInTheDocument()
})

test('copying the eval cases works while the model is still drafting: the two buttons do not share one lock', async () => {
  const cases = [{ question: 'Gói Pro giá bao nhiêu?', expect: 'Nói 3.500.000 đ', audience: 'PUBLIC', title: 'Giá gói Pro' }]
  const { calls } = serve({
    [`POST ${BASE}/drafts`]: { body: envelope({ created: [] }) },
    [`GET ${BASE}/eval-cases`]: { body: envelope(cases) },
  })
  const hold = holdRequests('/drafts')
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })

  await user.click(screen.getByRole('button', { name: 'Lumo soạn nháp từ câu yếu' }))
  await waitFor(() => expect(hold.started).toHaveLength(1))
  const copy = screen.getByRole('button', { name: 'Chép ca eval' })
  expect(copy).toBeEnabled()
  await user.click(copy)

  expect(await screen.findByText('Đã chép 1 ca kiểm tra vào bộ nhớ tạm.')).toBeInTheDocument()
  expect(calls.filter((call) => call.path === `${BASE}/eval-cases`)).toHaveLength(1)
  hold.release()
  expect(await screen.findByText(/Chưa có nháp mới/)).toBeInTheDocument()
  expect(hold.started).toHaveLength(1)
})

test('the Try reply appears inside a status region that was already on the page, so a screen reader announces it', async () => {
  serve({ [`POST ${BASE}/knowledge/1/try`]: { body: envelope({ reply: 'Gói Pro 3.500.000 đ mỗi tháng.' }) } })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Hỏi thử' }))
  const dialog = await screen.findByRole('dialog', { name: 'Hỏi thử với mục này' })
  const live = within(dialog).getByRole('status')
  expect(live).toBeEmptyDOMElement()

  await user.type(within(dialog).getByRole('textbox', { name: 'Câu hỏi' }), 'Gói Pro giá bao nhiêu?')
  await user.click(within(dialog).getByRole('button', { name: 'Hỏi thử' }))

  const answer = await within(dialog).findByRole('region', { name: 'Lumo trả lời' })
  expect(live).toContainElement(answer)
  expect(live).toBeInTheDocument()
})

test('the text in the approve dialog scrolls inside a named region the keyboard can reach', async () => {
  serve()
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Duyệt' }))
  const dialog = await screen.findByRole('dialog', { name: 'Duyệt mục này cho Lumo?' })

  const body = within(dialog).getByRole('region', { name: 'Nội dung mục cần duyệt' })
  expect(body).toHaveAttribute('tabindex', '0')
  expect(body).toHaveTextContent('Gói Pro 3.500.000 đ mỗi tháng.')
  body.focus()
  expect(body).toHaveFocus()
})

test('a refused approval for a body that still starts with the writer marker quotes that marker', async () => {
  serve({ [`POST ${BASE}/knowledge/1/approve`]: refused(400, 'INVALID_INPUT') })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Duyệt' }))
  const dialog = await screen.findByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: 'Duyệt' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent('"CẦN NGƯỜI VIẾT"')
})

test('after an approval the focus goes to the result notice, not to the page body, and stays there', async () => {
  serve({
    [`POST ${BASE}/knowledge/1/approve`]: () => {
      knowledge = knowledge.map((entry) => (entry.id === 1 ? { ...entry, status: 'APPROVED', updatedAt: '2026-11-30T01:00:00Z' } : entry))
      return { body: envelope(knowledge[0]) }
    },
  })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Duyệt' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Duyệt' }))

  await waitFor(() => expect(focusedText()).toContain('Đã duyệt "Giá gói Pro"'))
  // Nút Duyệt đã đi sang tab Đã duyệt: Radix không còn nút nào để trả focus về, focus phải ở nguyên chỗ
  await afterFocusReturn()
  expect(focusedText()).toContain('Đã duyệt "Giá gói Pro"')
})

test('after discarding a draft the focus goes to the result notice', async () => {
  serve({
    [`POST ${BASE}/knowledge/2/reject`]: () => {
      knowledge = knowledge.map((entry) => (entry.id === 2 ? { ...entry, status: 'REJECTED', updatedAt: '2026-11-30T01:00:00Z' } : entry))
      return { body: envelope(knowledge[1]) }
    },
  })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  await user.click(within(card('Duyệt phương án')).getByRole('button', { name: 'Bỏ' }))

  await waitFor(() => expect(focusedText()).toContain('Đã bỏ nháp "Duyệt phương án".'))
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Duyệt phương án' })).not.toBeInTheDocument())
  expect(focusedText()).toContain('Đã bỏ nháp "Duyệt phương án".')
})

test('after removing an approved entry the focus goes to the result notice', async () => {
  serve({
    [`POST ${BASE}/knowledge/3/retire`]: () => {
      knowledge = knowledge.map((entry) => (entry.id === 3 ? { ...entry, status: 'RETIRED', updatedAt: '2026-11-30T01:00:00Z' } : entry))
      return { body: envelope(knowledge[2]) }
    },
  })
  const user = renderPage()
  await user.click(await screen.findByRole('tab', { name: /^Đã duyệt/ }))
  await user.click(within(card('Giờ làm việc')).getByRole('button', { name: 'Gỡ' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Gỡ' }))

  await waitFor(() => expect(focusedText()).toContain('Đã gỡ "Giờ làm việc" khỏi Lumo.'))
  await afterFocusReturn()
  expect(focusedText()).toContain('Đã gỡ "Giờ làm việc" khỏi Lumo.')
})

test('the content changed behind an approval (409): the focus is not lost to the page body', async () => {
  serve({ [`POST ${BASE}/knowledge/1/approve`]: refused(409, 'ASSISTANT_KNOWLEDGE_STATE') })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  await user.click(within(card('Giá gói Pro')).getByRole('button', { name: 'Duyệt' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Duyệt' }))

  expect(await screen.findByText('Nội dung vừa đổi, hãy đọc lại rồi duyệt')).toBeInTheDocument()
  await afterFocusReturn()
  expect(document.activeElement).not.toBe(document.body)
})

test('discarding a draft that already changed state (409) says why, reloads the list and puts the focus on the notice', async () => {
  const { calls } = serve({ [`POST ${BASE}/knowledge/2/reject`]: refused(409, 'ASSISTANT_KNOWLEDGE_STATE') })
  const user = renderPage()
  await screen.findByRole('tab', { name: /^Nháp/ })
  expect(listReads(calls)).toBe(1)

  // Người khác đã duyệt nháp này trong lúc màn còn mở
  knowledge = knowledge.map((entry) => (entry.id === 2 ? { ...entry, status: 'APPROVED', updatedAt: '2026-11-30T01:00:00Z' } : entry))
  await user.click(within(card('Duyệt phương án')).getByRole('button', { name: 'Bỏ' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Chưa bỏ được "Duyệt phương án": Mục này vừa đổi trạng thái hoặc nội dung. Danh sách đã tải lại, hãy xem lại rồi thử lại.',
  )
  await waitFor(() => expect(listReads(calls)).toBe(2))
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Duyệt phương án' })).not.toBeInTheDocument())
  expect(tab('Đã duyệt')).toHaveTextContent('2')
  expect(focusedText()).toContain('Chưa bỏ được "Duyệt phương án"')
})

test('removing an entry that already changed state (409): the dialog closes, the notice says to read again, the list reloads and the focus is on the notice', async () => {
  const { calls } = serve({ [`POST ${BASE}/knowledge/3/retire`]: refused(409, 'ASSISTANT_KNOWLEDGE_STATE') })
  const user = renderPage()
  await user.click(await screen.findByRole('tab', { name: /^Đã duyệt/ }))
  expect(listReads(calls)).toBe(1)

  // Người khác đã gỡ mục này trong lúc màn còn mở
  knowledge = knowledge.map((entry) => (entry.id === 3 ? { ...entry, status: 'RETIRED', updatedAt: '2026-11-30T01:00:00Z' } : entry))
  await user.click(within(card('Giờ làm việc')).getByRole('button', { name: 'Gỡ' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Gỡ' }))

  expect(await screen.findByText('Mục này vừa đổi trạng thái hoặc nội dung. Danh sách đã tải lại, hãy xem lại rồi thử lại.')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await waitFor(() => expect(listReads(calls)).toBe(2))
  await waitFor(() => expect(tab('Đã duyệt')).toHaveTextContent('0'))
  await afterFocusReturn()
  expect(focusedText()).toContain('Mục này vừa đổi trạng thái hoặc nội dung')
})
