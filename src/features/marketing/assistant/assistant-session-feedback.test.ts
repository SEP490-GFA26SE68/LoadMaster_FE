import { afterEach, beforeEach, expect, test } from 'vitest'
import { NO_RATING, type RatingChoice } from './assistant-feedback'
import { NEW_RUN } from './assistant-proposal'
import { assistantSession } from './assistant-session'

/**
 * Đánh giá một câu trả lời ở phiên: `choice` là điều người dùng đã chọn (nút hiện theo đó), `saved` là điều máy chủ đang giữ, `sending` là có vòng gửi đang chạy. Chọn khi
 * đang gửi thì chỉ ghi lại — vòng gửi đang chạy lấy lựa chọn mới nhất sau lần gửi này, nên mỗi lúc chỉ một lời gọi và máy chủ kết thúc ở lựa chọn cuối. Lỗi thì nút về
 * điều máy chủ đang giữ. Cờ "tắt đánh giá" (503 `ASSISTANT_LEARNING_UNAVAILABLE`) sống cả phiên trang: qua "Bắt đầu lại" và đổi người, chỉ test mới xoá.
 */
const UP: RatingChoice = { rating: 'UP', reason: null }
const DOWN: RatingChoice = { rating: 'DOWN', reason: null }
const WRONG: RatingChoice = { rating: 'DOWN', reason: 'WRONG' }

const aiEntry = (replyId: string | null = 'r_1') =>
  ({ kind: 'ai', text: 'Gói Pro giá 3.500.000 đ.', links: [], handoff: { offered: false, ticketCode: null }, uiActions: [], preparedAt: '2026-11-30T03:00:00.000Z', proposal: null, run: NEW_RUN, replyId, conversationId: 'c_1', rating: NO_RATING }) as const

/** Mục `ai` cuối của phiên. */
function last() {
  const entry = assistantSession.get().entries.at(-1)
  if (entry?.kind !== 'ai') throw new Error('ai entry expected')
  return entry
}

beforeEach(() => {
  assistantSession.reset()
  assistantSession.append(aiEntry())
})

afterEach(() => {
  assistantSession.reset()
})

test('the first choice starts the sender and shows at once; the sender then takes it, and has nothing more once the server holds it', () => {
  const { id } = last()

  expect(assistantSession.chooseRating(id, UP)).toBe(true)
  expect(last().rating).toStrictEqual({ choice: UP, saved: null, sending: true, failed: false })

  expect(assistantSession.nextRating(id)).toStrictEqual(UP)
  assistantSession.savedRating(id, UP)
  expect(assistantSession.nextRating(id)).toBeNull()
  expect(last().rating).toStrictEqual({ choice: UP, saved: UP, sending: false, failed: false })
})

test('choosing the same thing again is nothing: no second sender', () => {
  const { id } = last()
  assistantSession.chooseRating(id, UP)

  expect(assistantSession.chooseRating(id, UP)).toBe(false)
  expect(last().rating.sending).toBe(true)
})

test('a change of mind while a send is on is only recorded; the sender takes the last choice after this send, skipping the ones in between', () => {
  const { id } = last()
  assistantSession.chooseRating(id, UP)
  expect(assistantSession.nextRating(id)).toStrictEqual(UP)

  expect(assistantSession.chooseRating(id, DOWN)).toBe(false)
  expect(assistantSession.chooseRating(id, WRONG)).toBe(false)
  expect(last().rating.choice).toStrictEqual(WRONG)

  assistantSession.savedRating(id, UP)
  expect(assistantSession.nextRating(id)).toStrictEqual(WRONG)
  assistantSession.savedRating(id, WRONG)
  expect(assistantSession.nextRating(id)).toBeNull()
  expect(last().rating).toStrictEqual({ choice: WRONG, saved: WRONG, sending: false, failed: false })
})

test('changing back to what the server already holds while a send is on leaves nothing more to send', () => {
  const { id } = last()
  assistantSession.chooseRating(id, UP)
  assistantSession.nextRating(id)
  assistantSession.chooseRating(id, DOWN)
  assistantSession.chooseRating(id, UP)

  assistantSession.savedRating(id, UP)

  expect(assistantSession.nextRating(id)).toBeNull()
  expect(last().rating.choice).toStrictEqual(UP)
})

test('after the server holds a choice, a later one starts a new sender', () => {
  const { id } = last()
  assistantSession.chooseRating(id, UP)
  assistantSession.nextRating(id)
  assistantSession.savedRating(id, UP)
  assistantSession.nextRating(id)

  expect(assistantSession.chooseRating(id, WRONG)).toBe(true)
  expect(assistantSession.nextRating(id)).toStrictEqual(WRONG)
})

test('a failure puts the button back to what the server holds, says so once, and the sender stops; the next choice starts clean', () => {
  const { id } = last()
  assistantSession.chooseRating(id, UP)
  assistantSession.nextRating(id)
  assistantSession.savedRating(id, UP)
  assistantSession.nextRating(id)
  assistantSession.chooseRating(id, DOWN)
  assistantSession.nextRating(id)

  assistantSession.failRating(id)

  expect(last().rating).toStrictEqual({ choice: UP, saved: UP, sending: false, failed: true })
  expect(assistantSession.chooseRating(id, DOWN)).toBe(true)
  expect(last().rating).toStrictEqual({ choice: DOWN, saved: UP, sending: true, failed: false })
})

test('a failure of the very first send goes back to no choice at all', () => {
  const { id } = last()
  assistantSession.chooseRating(id, UP)
  assistantSession.nextRating(id)

  assistantSession.failRating(id)

  expect(last().rating).toStrictEqual({ choice: null, saved: null, sending: false, failed: true })
})

test('an entry that is not there any more (start over, another person) has nothing to rate or send', () => {
  const { id } = last()
  assistantSession.chooseRating(id, UP)

  assistantSession.restart()

  expect(assistantSession.chooseRating(id, DOWN)).toBe(false)
  expect(assistantSession.nextRating(id)).toBeNull()
  expect(() => {
    assistantSession.savedRating(id, UP)
    assistantSession.failRating(id)
  }).not.toThrow()
  expect(assistantSession.get().entries).toStrictEqual([])
})

test('an answer without an id of the server, or something that is not an answer, cannot be rated', () => {
  assistantSession.append(aiEntry(null), { kind: 'fallback' })
  const [, withoutId, fallback] = assistantSession.get().entries

  expect(assistantSession.chooseRating(withoutId?.id ?? 0, UP)).toBe(false)
  expect(assistantSession.chooseRating(fallback?.id ?? 0, UP)).toBe(false)
  expect(assistantSession.chooseRating(999, UP)).toBe(false)
})

test('turning rating off hides it for the whole page session: no new choices, and start over, another person and a new answer do not bring it back', () => {
  const { id } = last()
  expect(assistantSession.get().feedbackOff).toBe(false)

  assistantSession.setFeedbackOff()

  expect(assistantSession.get().feedbackOff).toBe(true)
  expect(assistantSession.chooseRating(id, UP)).toBe(false)
  assistantSession.restart()
  assistantSession.bind('app:A')
  assistantSession.bind('app:B')
  expect(assistantSession.get().feedbackOff).toBe(true)
})

test('only a reset (tests) brings rating back', () => {
  assistantSession.setFeedbackOff()

  assistantSession.reset()

  expect(assistantSession.get().feedbackOff).toBe(false)
})
