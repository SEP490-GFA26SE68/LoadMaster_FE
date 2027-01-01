import { describe, expect, test } from 'vitest'
import type { SupportTicket, TicketReply } from '@/lib/mock-db'
import { longestWaiting, ticketTurn, waitedFor, waitingMessage } from './ticket-view'

/** Lượt của ai ở một yêu cầu hỗ trợ, đọc từ người hỗ trợ đang xem (dấu ở đầu dòng của `/ho-tro`, hàng chờ ở cột phải). */
const ticket = (over: Partial<SupportTicket>): SupportTicket => ({
  id: 'TKT-001',
  companyId: 'LOG-001',
  senderId: 'US-0001',
  senderName: 'Người gửi mẫu',
  kind: 'TECHNICAL',
  title: 'Planner tải chậm',
  description: 'Mở phương án mất 10 giây.',
  status: 'OPEN',
  replies: [],
  createdAt: '2026-09-14T02:00:00.000Z',
  updatedAt: '2026-09-14T02:00:00.000Z',
  ...over,
})

const reply = (authorRole: TicketReply['authorRole'], at: string): TicketReply => ({ authorId: authorRole, authorName: authorRole, authorRole, text: 'Nội dung', at })

describe('ticketTurn', () => {
  test('a ticket nobody has taken waits for support, even one reopened after an answer', () => {
    expect(ticketTurn(ticket({}))).toBe('support')
    expect(ticketTurn(ticket({ replies: [reply('systemSupporter', '2026-09-14T03:00:00.000Z')] }))).toBe('support')
  })

  test('a ticket in progress waits for support only when the last message is the requester\'s', () => {
    const asked = reply('dispatcher', '2026-09-14T04:00:00.000Z')
    const answered = reply('systemSupporter', '2026-09-14T03:00:00.000Z')
    expect(ticketTurn(ticket({ status: 'IN_PROGRESS', replies: [answered, asked] }))).toBe('support')
    expect(ticketTurn(ticket({ status: 'IN_PROGRESS', replies: [answered] }))).toBe('requester')
    // Danh sách của máy chủ không kèm trao đổi: không biết ai nhắn cuối thì không nói là đang chờ
    expect(ticketTurn(ticket({ status: 'IN_PROGRESS' }))).toBe('handling')
  })

  test('a ticket held by another supporter, or finished, never waits for the viewer', () => {
    const asked = [reply('dispatcher', '2026-09-14T04:00:00.000Z')]
    expect(ticketTurn(ticket({ status: 'IN_PROGRESS', lockedByOther: true, replies: asked }))).toBe('other')
    expect(ticketTurn(ticket({ status: 'RESOLVED', replies: asked }))).toBe('done')
    expect(ticketTurn(ticket({ status: 'CLOSED', replies: asked }))).toBe('done')
  })
})

test('the waiting line starts with the ticket that has waited longest, counted from the first message left unanswered', () => {
  const fresh = ticket({ id: 'A', createdAt: '2026-09-14T08:00:00.000Z' })
  const old = ticket({ id: 'B', createdAt: '2026-09-13T08:00:00.000Z' })
  const chatting = ticket({
    id: 'C', status: 'IN_PROGRESS', createdAt: '2026-09-01T08:00:00.000Z',
    replies: [reply('systemSupporter', '2026-09-02T08:00:00.000Z'), reply('dispatcher', '2026-09-14T01:00:00.000Z'), reply('dispatcher', '2026-09-14T09:00:00.000Z')],
  })
  const closed = ticket({ id: 'D', status: 'CLOSED', createdAt: '2026-08-01T08:00:00.000Z' })
  expect(waitingMessage(chatting)).toMatchObject({ text: 'Nội dung', at: '2026-09-14T01:00:00.000Z' })
  expect(waitingMessage(old)).toStrictEqual({ text: 'Mở phương án mất 10 giây.', at: '2026-09-13T08:00:00.000Z' })
  expect(longestWaiting([fresh, old, chatting, closed]).map(({ id }) => id)).toStrictEqual(['B', 'C', 'A'])
})

test('the time waited reads in the largest whole unit, never below one minute', () => {
  const now = Date.parse('2026-09-14T08:00:00.000Z')
  expect(waitedFor('2026-09-14T07:59:50.000Z', now)).toStrictEqual({ unit: 'minutes', count: 1 })
  expect(waitedFor('2026-09-14T07:01:00.000Z', now)).toStrictEqual({ unit: 'minutes', count: 59 })
  expect(waitedFor('2026-09-13T08:30:00.000Z', now)).toStrictEqual({ unit: 'hours', count: 23 })
  expect(waitedFor('2026-09-11T07:00:00.000Z', now)).toStrictEqual({ unit: 'days', count: 3 })
})
