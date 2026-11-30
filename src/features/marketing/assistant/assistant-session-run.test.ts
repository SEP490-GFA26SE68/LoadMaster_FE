import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { NO_RATING } from './assistant-feedback'
import { NEW_RUN, actionCardOf } from './assistant-proposal'
import type { ActionProposalDto } from './assistant-dto'
import { assistantSession } from './assistant-session'

/**
 * Phần của phiên dành cho thẻ chạy tối ưu 3D và chuỗi bước: tiến độ của việc chạy nằm ở mục của thẻ (không ở state của thành phần), hai thẻ tối ưu của một chuyến không chạy cùng lúc, và hai bộ đếm
 * của chuỗi — lượt người dùng tự gõ, lượt Lumo tự gửi liên tiếp.
 */
const card = (tripId: number, patch: Record<string, unknown> = {}) =>
  actionCardOf({ id: `k_${tripId}`, type: 'RUN_OPTIMIZATION', tripId, tripCode: `TRIP-${tripId}`, backToDraft: false, creditCost: 2, creditBalance: 8, nextSteps: [], ...patch } as unknown as ActionProposalDto)

const aiEntry = (proposal: ReturnType<typeof card>) =>
  ({ kind: 'ai', text: 'Mình đã soạn thẻ.', links: [], handoff: { offered: false, ticketCode: null }, uiActions: [], preparedAt: '2026-11-29T07:05:00.000Z', proposal, run: NEW_RUN, replyId: null, conversationId: 'c-1', rating: NO_RATING }) as const

const entries = () => assistantSession.get().entries
const lastId = () => entries().at(-1)?.id ?? 0
const run = (id: number) => {
  const entry = entries().find((candidate) => candidate.id === id)
  if (entry?.kind !== 'ai') throw new Error('ai entry expected')
  return entry.run
}

beforeEach(() => {
  assistantSession.reset()
  assistantSession.bind('app:US-1')
  assistantSession.setSignedIn('US-1')
})

afterEach(() => {
  assistantSession.reset()
})

describe('the progress of a run', () => {
  test('is written while the card runs, and stays on the entry when the run ends — that is how the card says "still running"', () => {
    assistantSession.append(aiEntry(card(14)))
    const id = lastId()
    assistantSession.startProposal(id)
    expect(run(id).progress).toBeUndefined()

    assistantSession.setProposalProgress(id, { phase: 'waiting', status: 'RUNNING', attached: false })
    expect(run(id).progress).toStrictEqual({ phase: 'waiting', status: 'RUNNING', attached: false })

    assistantSession.setProposalProgress(id, { phase: 'long' })
    assistantSession.endProposal(id)
    expect(run(id)).toStrictEqual({ status: 'done', results: {}, progress: { phase: 'long' } })
  })

  test('tells the subscribers only when it changed: the same status read again does not redraw the card', () => {
    assistantSession.append(aiEntry(card(14)))
    const id = lastId()
    assistantSession.startProposal(id)
    let heard = 0
    const stop = assistantSession.subscribe(() => { heard += 1 })

    assistantSession.setProposalProgress(id, { phase: 'waiting', status: 'RUNNING', attached: false })
    expect(heard).toBe(1)
    const before = run(id)

    assistantSession.setProposalProgress(id, { phase: 'waiting', status: 'RUNNING', attached: false })
    expect(heard).toBe(1)
    expect(run(id)).toBe(before)

    assistantSession.setProposalProgress(id, { phase: 'waiting', status: 'QUEUED', attached: false })
    assistantSession.setProposalProgress(id, { phase: 'waiting', status: 'QUEUED', attached: true })
    assistantSession.setProposalProgress(id, { phase: 'long' })
    assistantSession.setProposalProgress(id, { phase: 'long' })
    expect(heard).toBe(4)
    stop()
  })

  test('is not written for a card nobody pressed, one already done, or one that is gone', () => {
    assistantSession.append(aiEntry(card(14)))
    const id = lastId()

    assistantSession.setProposalProgress(id, { phase: 'long' })
    expect(run(id)).toBe(NEW_RUN)

    assistantSession.startProposal(id)
    assistantSession.endProposal(id)
    assistantSession.setProposalProgress(id, { phase: 'pending' })
    expect(run(id).progress).toBeUndefined()

    expect(() => assistantSession.setProposalProgress(999, { phase: 'long' })).not.toThrow()
  })
})

describe('two optimization cards of one trip', () => {
  test('the second one is told the first is running — only while it runs, only for the same trip, never itself', () => {
    assistantSession.append(aiEntry(card(14)), aiEntry(card(14)), aiEntry(card(15)))
    const [first, second, other] = entries().map((entry) => entry.id) as [number, number, number]

    expect(assistantSession.optimizationRunning(second, '14')).toBe(false)

    assistantSession.startProposal(first)
    expect(assistantSession.optimizationRunning(second, '14')).toBe(true)
    expect(assistantSession.optimizationRunning(first, '14')).toBe(false)
    expect(assistantSession.optimizationRunning(other, '15')).toBe(false)

    assistantSession.endProposal(first)
    expect(assistantSession.optimizationRunning(second, '14')).toBe(false)
  })

  test('a running card of another kind does not count', () => {
    assistantSession.append(aiEntry(card(14, { type: 'OPTIMIZE_ROUTE' })), aiEntry(card(14)))
    const [route, optimize] = entries().map((entry) => entry.id) as [number, number]

    assistantSession.startProposal(route)

    expect(assistantSession.optimizationRunning(optimize, '14')).toBe(false)
  })
})

describe('the counters of the chain', () => {
  test('a message the user typed counts as typed and resets the run of automatic ones; an automatic one only adds to that run', () => {
    expect([assistantSession.typedTurns(), assistantSession.autoTurns()]).toStrictEqual([0, 0])

    assistantSession.append({ kind: 'user', text: 'Chạy tối ưu giúp mình' })
    assistantSession.append({ kind: 'user', text: 'Tiếp tục các bước còn lại', auto: true })
    assistantSession.append({ kind: 'user', text: 'Tiếp tục các bước còn lại', auto: true })
    expect([assistantSession.typedTurns(), assistantSession.autoTurns()]).toStrictEqual([1, 2])

    assistantSession.append({ kind: 'user', text: 'Khoan đã' })
    expect([assistantSession.typedTurns(), assistantSession.autoTurns()]).toStrictEqual([2, 0])
  })

  test('answers, cards and other lines do not count', () => {
    assistantSession.append(aiEntry(card(14)), { kind: 'fallback' }, { kind: 'error' })

    expect([assistantSession.typedTurns(), assistantSession.autoTurns()]).toStrictEqual([0, 0])
  })

  test('"Bắt đầu lại" and another person starting to chat begin the count again', () => {
    assistantSession.append({ kind: 'user', text: 'a' }, { kind: 'user', text: 'b', auto: true })

    assistantSession.restart()
    expect([assistantSession.typedTurns(), assistantSession.autoTurns()]).toStrictEqual([0, 0])

    assistantSession.append({ kind: 'user', text: 'a' }, { kind: 'user', text: 'b', auto: true })
    assistantSession.bind('app:US-2')
    expect([assistantSession.typedTurns(), assistantSession.autoTurns()]).toStrictEqual([0, 0])
  })
})

describe('a press that ends before anything was sent', () => {
  test('puts the card back to open with nothing on it, so it can be pressed again — and it is not "running" any more', () => {
    assistantSession.append(aiEntry(card(14)), aiEntry(card(14)))
    const [first, second] = entries().map((entry) => entry.id) as [number, number]
    assistantSession.startProposal(first)
    assistantSession.setProposalProgress(first, { phase: 'waiting', status: 'RUNNING', attached: true })
    expect(assistantSession.optimizationRunning(second, '14')).toBe(true)

    expect(assistantSession.reopenProposal(first)).toBe(true)

    expect(run(first)).toStrictEqual({ status: 'open', results: {} })
    expect(assistantSession.proposalRunning(first)).toBe(false)
    expect(assistantSession.optimizationRunning(second, '14')).toBe(false)
    expect(assistantSession.startProposal(first)).toBe(true)
  })

  test('does nothing for a card nobody pressed, one already done or dismissed, one cut by a sign-out, or one that is gone', () => {
    assistantSession.append(aiEntry(card(14)), aiEntry(card(15)), aiEntry(card(16)), aiEntry(card(17)))
    const [open, done, dismissed, cut] = entries().map((entry) => entry.id) as [number, number, number, number]
    assistantSession.startProposal(done)
    assistantSession.endProposal(done)
    assistantSession.dismissProposal(dismissed)
    assistantSession.startProposal(cut)
    assistantSession.setSignedIn(null)

    expect(assistantSession.reopenProposal(open)).toBe(false)
    expect(assistantSession.reopenProposal(done)).toBe(false)
    expect(assistantSession.reopenProposal(dismissed)).toBe(false)
    expect(assistantSession.reopenProposal(cut)).toBe(false)
    expect(assistantSession.reopenProposal(999)).toBe(false)
    expect(run(open)).toBe(NEW_RUN)
    expect(run(done).status).toBe('done')
    expect(run(dismissed).status).toBe('dismissed')
    expect(run(cut).status).toBe('running')
  })
})
