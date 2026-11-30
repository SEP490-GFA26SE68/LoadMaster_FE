import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { NO_RATING } from './assistant-feedback'
import { CHAIN_MAX, chainWatch, continueChain, registerChainSender } from './assistant-chain'
import { NEW_RUN, actionCardOf } from './assistant-proposal'
import type { ActionProposalDto } from './assistant-dto'
import { assistantSession } from './assistant-session'

/**
 * Chuỗi bước (`assistant-chain.ts`): thẻ `DONE` có bước tiếp **và** máy chủ đã nhận lời báo kết cục thì Lumo tự gửi một lượt "Tiếp tục các bước còn lại". Mọi chốt hỏi **sau** khi chờ lời báo, vì lúc đó người dùng
 * có thể đã làm gì khác: cùng hội thoại, cùng người, không có lượt đang chờ, chưa gõ gì từ lúc thẻ xong, chưa "Bắt đầu lại", khung chat còn dựng và đang mở, và chưa quá `CHAIN_MAX` lượt tự gửi liên tiếp.
 */
const PERSON = 'US-1'

const card = actionCardOf({ id: 'k_1', type: 'OPTIMIZE_ROUTE', tripId: 14, tripCode: 'TRIP-2026-1101', backToDraft: false, nextSteps: ['APPROVE_ROUTE'] } as unknown as ActionProposalDto)

const aiEntry = (conversationId = 'c-1') =>
  ({ kind: 'ai', text: 'Mình đã soạn thẻ.', links: [], handoff: { offered: false, ticketCode: null }, uiActions: [], preparedAt: '2026-11-29T07:05:00.000Z', proposal: card, run: NEW_RUN, replyId: null, conversationId, rating: NO_RATING }) as const

let sent = 0
let unregister = () => {}

/** Phiên như lúc thẻ vừa xong: người `US-1` ở hội thoại `c-1`, khung chat mở, lượt hỏi đã trả lời. */
beforeEach(() => {
  assistantSession.reset()
  assistantSession.bind(`app:${PERSON}`)
  assistantSession.setSignedIn(PERSON)
  assistantSession.setConversationId('app', 'c-1')
  assistantSession.setOpen(true)
  assistantSession.append({ kind: 'user', text: 'Tối ưu tuyến giúp mình' }, aiEntry())
  sent = 0
  unregister = registerChainSender(() => {
    sent += 1
    return true
  })
})

afterEach(() => {
  unregister()
  assistantSession.reset()
})

const entryId = () => assistantSession.get().entries.find((entry) => entry.kind === 'ai')?.id ?? 0
const watch = () => chainWatch(entryId(), PERSON)

/** Lời báo kết cục mà test tự quyết lúc nào xong. */
function reported() {
  let settle: (received: boolean) => void = () => {}
  const promise = new Promise<boolean>((resolve) => { settle = resolve })
  return { promise, settle }
}

test('sends exactly one turn, and only after the server has taken the outcome', async () => {
  const { promise, settle } = reported()
  const chained = continueChain(watch(), promise)

  await Promise.resolve()
  expect(sent).toBe(0)

  settle(true)
  expect(await chained).toBe(true)
  expect(sent).toBe(1)
})

test('sends nothing when the server did not take the outcome', async () => {
  expect(await continueChain(watch(), Promise.resolve(false))).toBe(false)
  expect(sent).toBe(0)
})

test('a report that blows up is a report that was not taken', async () => {
  expect(await continueChain(watch(), Promise.reject(new Error('boom')))).toBe(false)
  expect(sent).toBe(0)
})

describe('the guards, asked after the wait', () => {
  test('a turn is waiting for its answer', async () => {
    const { promise, settle } = reported()
    const chained = continueChain(watch(), promise)
    assistantSession.setPending(true)
    settle(true)

    expect(await chained).toBe(false)
    expect(sent).toBe(0)
  })

  test('the user typed another message since the card finished', async () => {
    const { promise, settle } = reported()
    const chained = continueChain(watch(), promise)
    assistantSession.append({ kind: 'user', text: 'Khoan, cho mình hỏi cái khác' })
    settle(true)

    expect(await chained).toBe(false)
    expect(sent).toBe(0)
  })

  test('the user pressed "Bắt đầu lại"', async () => {
    const { promise, settle } = reported()
    const chained = continueChain(watch(), promise)
    assistantSession.restart()
    assistantSession.setConversationId('app', 'c-1')
    settle(true)

    expect(await chained).toBe(false)
    expect(sent).toBe(0)
  })

  test('the card belongs to another conversation than the one the chat is in now', async () => {
    const { promise, settle } = reported()
    const chained = continueChain(watch(), promise)
    assistantSession.setConversationId('app', 'c-2')
    settle(true)

    expect(await chained).toBe(false)
    expect(sent).toBe(0)
  })

  test('another person is signed in — or nobody', async () => {
    for (const next of ['US-2', null]) {
      const { promise, settle } = reported()
      const chained = continueChain(watch(), promise)
      assistantSession.setSignedIn(next)
      settle(true)

      expect(await chained).toBe(false)
      assistantSession.setSignedIn(PERSON)
    }
    expect(sent).toBe(0)
  })

  test('the chat is closed: nothing is sent and the card result simply stays', async () => {
    const { promise, settle } = reported()
    const chained = continueChain(watch(), promise)
    assistantSession.setOpen(false)
    settle(true)

    expect(await chained).toBe(false)
    expect(sent).toBe(0)
  })

  test('the chat is not mounted at all (nobody registered a sender)', async () => {
    unregister()

    expect(await continueChain(watch(), Promise.resolve(true))).toBe(false)
  })

  test('the card is gone from the conversation', async () => {
    const stale = chainWatch(9999, PERSON)

    expect(await continueChain(stale, Promise.resolve(true))).toBe(false)
    expect(sent).toBe(0)
  })

  test('the sender itself declines (a turn started in the meantime)', async () => {
    unregister()
    unregister = registerChainSender(() => false)

    expect(await continueChain(watch(), Promise.resolve(true))).toBe(false)
  })

  test('the sender throws: the chain says it did not send, and does not reject', async () => {
    unregister()
    unregister = registerChainSender(() => { throw new Error('the chat blew up') })

    await expect(continueChain(watch(), Promise.resolve(true))).resolves.toBe(false)
  })
})

describe('at most CHAIN_MAX automatic turns in a row', () => {
  test('the limit is six', () => {
    expect(CHAIN_MAX).toBe(6)
  })

  test('the sixth one still goes, the seventh does not, and a turn the user typed starts the count again', async () => {
    for (let count = 1; count <= CHAIN_MAX - 1; count += 1) assistantSession.append({ kind: 'user', text: 'Tiếp tục các bước còn lại', auto: true })
    expect(assistantSession.autoTurns()).toBe(CHAIN_MAX - 1)

    expect(await continueChain(watch(), Promise.resolve(true))).toBe(true)

    assistantSession.append({ kind: 'user', text: 'Tiếp tục các bước còn lại', auto: true })
    expect(assistantSession.autoTurns()).toBe(CHAIN_MAX)
    expect(await continueChain(watch(), Promise.resolve(true))).toBe(false)
    expect(sent).toBe(1)

    assistantSession.append({ kind: 'user', text: 'Ừ, làm tiếp đi' })
    expect(await continueChain(watch(), Promise.resolve(true))).toBe(true)
    expect(sent).toBe(2)
  })
})

describe('the sender slot', () => {
  test('the last chat that registered is the one that sends, and an old one leaving does not unplug the new one', async () => {
    const first = vi.fn(() => true)
    const second = vi.fn(() => true)
    unregister()
    const leaveFirst = registerChainSender(first)
    const leaveSecond = registerChainSender(second)

    leaveFirst()
    expect(await continueChain(watch(), Promise.resolve(true))).toBe(true)
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).not.toHaveBeenCalled()

    leaveSecond()
    expect(await continueChain(watch(), Promise.resolve(true))).toBe(false)
  })
})
