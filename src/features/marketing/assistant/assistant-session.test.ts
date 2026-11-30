import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { NO_RATING } from './assistant-feedback'
import { NEW_RUN, proposalOf, type AssistantProposal } from './assistant-proposal'
import { assistantSession } from './assistant-session'

/**
 * Phiên trò chuyện: phần của thẻ đề xuất. Thẻ chạy một lần (`open` → `running` → `done`), kết quả từng yêu cầu ghi vào đúng mục của phiên —
 * không ở state của thành phần, nên đóng khung chat giữa chừng không làm mất. Mục đã mất (bắt đầu lại, đổi người) thì không có gì để ghi.
 */
const PROPOSAL = proposalOf({
  type: 'ASSIGN_REQUIREMENTS',
  tripId: 14,
  tripCode: 'TRIP-2026-1101',
  backToDraft: false,
  items: [
    { requirementId: 31, customerName: 'A', destination: 'X', deadline: null, packages: 1 },
    { requirementId: 32, customerName: 'B', destination: 'Y', deadline: null, packages: 2 },
  ],
}) as AssistantProposal

const aiEntry = (proposal: AssistantProposal | null = PROPOSAL) =>
  ({ kind: 'ai', text: 'Mình đã soạn thẻ.', links: [], handoff: { offered: false, ticketCode: null }, uiActions: [], preparedAt: '2026-11-29T07:05:00.000Z', proposal, run: NEW_RUN, replyId: null, conversationId: 'c-1', rating: NO_RATING }) as const

/** Mục `ai` cuối của phiên. */
function card() {
  const entry = assistantSession.get().entries.at(-1)
  if (entry?.kind !== 'ai') throw new Error('ai entry expected')
  return entry
}

beforeEach(() => {
  assistantSession.reset()
  assistantSession.bind('app:US-1')
  assistantSession.setSignedIn('US-1')
  assistantSession.append(aiEntry())
})

afterEach(() => {
  assistantSession.reset()
})

test('starting is allowed once, and the state flips before anyone can ask again', () => {
  const { id } = card()
  expect(assistantSession.startProposal(id)).toBe(true)
  expect(card().run).toStrictEqual({ status: 'running', results: {} })
  expect(assistantSession.startProposal(id)).toBe(false)
})

test('an entry that is not there, or has no card, cannot be started', () => {
  expect(assistantSession.startProposal(999)).toBe(false)
  assistantSession.append(aiEntry(null))
  expect(assistantSession.startProposal(card().id)).toBe(false)
  assistantSession.append({ kind: 'fallback' })
  expect(assistantSession.startProposal(assistantSession.get().entries.at(-1)?.id ?? 0)).toBe(false)
})

test('results land in the entry one by one, and ending the run is idempotent', () => {
  const { id } = card()
  const error = new Error('409')
  assistantSession.startProposal(id)
  assistantSession.setProposalResult(id, '31', { ok: true })
  assistantSession.setProposalResult(id, '32', { ok: false, error })
  assistantSession.endProposal(id)
  assistantSession.endProposal(id)
  expect(card().run).toStrictEqual({ status: 'done', results: { 31: { ok: true }, 32: { ok: false, error } } })
})

test('skipping works only on a card nobody has pressed', () => {
  const { id } = card()
  assistantSession.dismissProposal(id)
  expect(card().run.status).toBe('dismissed')
  expect(assistantSession.startProposal(id)).toBe(false)

  assistantSession.append(aiEntry())
  const running = card().id
  assistantSession.startProposal(running)
  assistantSession.dismissProposal(running)
  expect(card().run.status).toBe('running')
})

test('a result for an entry that is gone is dropped without a sound and without waking anyone', () => {
  const { id } = card()
  assistantSession.startProposal(id)
  assistantSession.restart()
  const listener = vi.fn()
  const stop = assistantSession.subscribe(listener)

  assistantSession.setProposalResult(id, '31', { ok: true })
  assistantSession.endProposal(id)
  assistantSession.dismissProposal(id)

  stop()
  expect(listener).not.toHaveBeenCalled()
  expect(assistantSession.get().entries).toStrictEqual([])
})

test('a run keeps going only while the person who pressed Xác nhận is signed in, whatever launchers are on the page', () => {
  const { id } = card()
  assistantSession.startProposal(id)
  expect(assistantSession.proposalRunning(id)).toBe(true)

  // mục không có hay chưa bắt đầu thì không "đang chạy"
  expect(assistantSession.proposalRunning(999)).toBe(false)

  // không nút mở trợ lý nào trên màn (chuyển sang màn toàn màn hình, chunk của Planner chưa tải): người vẫn đăng nhập thì chạy tiếp
  assistantSession.bind('app:US-1')
  expect(assistantSession.proposalRunning(id)).toBe(true)
})

test('signing out stops the run, and the same person coming back does not wake it up again', () => {
  const { id } = card()
  assistantSession.startProposal(id)

  assistantSession.setSignedIn(null)
  expect(assistantSession.proposalRunning(id)).toBe(false)

  assistantSession.setSignedIn('US-1')
  expect(assistantSession.proposalRunning(id)).toBe(false)
  // chưa kết thúc: vòng gửi còn đang chờ lời gọi cuối rồi mới đánh dấu xong
  expect(card().run.status).toBe('running')
})

test('another person signing in stops the run even when nothing else changed (no launcher, no bind)', () => {
  const { id } = card()
  assistantSession.startProposal(id)

  assistantSession.setSignedIn('US-2')

  expect(assistantSession.proposalRunning(id)).toBe(false)
})

test('who is signed in is remembered as AssistantSignedIn told it', () => {
  expect(assistantSession.signedIn()).toBe('US-1')
  assistantSession.setSignedIn(null)
  expect(assistantSession.signedIn()).toBe(null)
  assistantSession.reset()
  expect(assistantSession.signedIn()).toBe(null)
})

test('where nobody tells who is signed in (a tree without AssistantSignedIn, as in unit tests) a run is not cut short', () => {
  assistantSession.reset()
  assistantSession.bind('app:US-1')
  assistantSession.append(aiEntry())
  const { id } = card()

  assistantSession.startProposal(id)

  expect(assistantSession.proposalRunning(id)).toBe(true)
  assistantSession.setSignedIn('US-1')
  expect(assistantSession.proposalRunning(id)).toBe(false)
})

test('"Bắt đầu lại" ends a run, and the entry of a new card never reuses its id', () => {
  const { id } = card()
  assistantSession.startProposal(id)
  assistantSession.restart()
  expect(assistantSession.proposalRunning(id)).toBe(false)

  assistantSession.append(aiEntry())
  expect(card().id).not.toBe(id)
  expect(assistantSession.proposalRunning(id)).toBe(false)
})

test('a run that has finished is no longer running', () => {
  const { id } = card()
  assistantSession.startProposal(id)
  assistantSession.endProposal(id)
  expect(assistantSession.proposalRunning(id)).toBe(false)
})

test('the conversation of a card is the one on its own entry, whatever conversation the session is in by now; a missing entry or a card-less one has none', () => {
  const { id } = card()
  assistantSession.setConversationId('app', 'c-2')

  expect(assistantSession.cardConversationId(id)).toBe('c-1')
  expect(assistantSession.cardConversationId(999)).toBeNull()
  assistantSession.append(aiEntry(null))
  expect(assistantSession.cardConversationId(card().id)).toBeNull()
})
