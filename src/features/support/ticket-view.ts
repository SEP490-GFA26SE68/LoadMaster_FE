import type { SupportTicket } from '@/lib/mock-db'
import type { Role } from '@/types/user'

/**
 * CHỈ ĐỂ HIỂN THỊ — không phải kiểm soát truy cập. Chọn yêu cầu nào được vẽ cho giống kho mẫu: Hỗ trợ khách hàng thấy mọi yêu cầu, mọi
 * người khác (kể cả hai vai trò nền tảng còn lại) chỉ thấy yêu cầu do chính mình gửi. Backend vẫn gửi về trình duyệt mọi yêu cầu của công
 * ty cho mọi người của công ty: dữ liệu của đồng nghiệp nằm sẵn trong phản hồi mạng, chặn thật là việc của backend.
 */
export function ticketsToDisplay(
  tickets: readonly SupportTicket[],
  viewer: { readonly id: string; readonly role: Role | null },
): SupportTicket[] {
  if (viewer.role === 'systemSupporter') {
    return tickets.map((ticket) => (
      ticket.status === 'IN_PROGRESS' && ticket.assignedToId !== undefined && ticket.assignedToId !== viewer.id
        ? { ...ticket, lockedByOther: true }
        : ticket
    ))
  }
  return tickets.filter((ticket) => ticket.senderId === viewer.id)
}

/**
 * Yêu cầu của danh sách kèm trao đổi đọc riêng (`SUPPORT_SOURCE.threads`): chỉ lấy trao đổi, các trường khác giữ của danh sách — khoá xử
 * lý theo người xem (`lockedByOther`) chỉ danh sách tính.
 */
export function withThread(ticket: SupportTicket, threads: ReadonlyMap<string, SupportTicket>): SupportTicket {
  const thread = threads.get(ticket.id)
  return thread === undefined ? ticket : { ...ticket, replies: thread.replies }
}

/**
 * Lượt của ai, đọc từ người hỗ trợ đang xem: `support` — khách đang chờ trả lời (chưa ai nhận, hoặc tin cuối là của khách) ·
 * `requester` — đội hỗ trợ đã trả lời, chờ khách · `handling` — đang xử lý mà chưa có trao đổi nào để đọc (danh sách của máy chủ không kèm
 * trao đổi, nên không biết ai nhắn cuối) · `other` — nhân viên khác đang giữ · `done` — đã giải quyết hoặc đã đóng.
 */
export type TicketTurn = 'support' | 'requester' | 'handling' | 'other' | 'done'

export function ticketTurn(ticket: SupportTicket): TicketTurn {
  if (ticket.status === 'RESOLVED' || ticket.status === 'CLOSED') return 'done'
  if (ticket.lockedByOther) return 'other'
  if (ticket.status === 'OPEN') return 'support'
  const last = ticket.replies.at(-1)
  if (last === undefined) return 'handling'
  return last.authorRole === 'systemSupporter' ? 'requester' : 'support'
}

/**
 * Tin khách đang chờ được trả lời và lúc bắt đầu chờ: tin đầu tiên của khách sau lần đội hỗ trợ trả lời gần nhất; chưa được trả lời lần
 * nào, hoặc yêu cầu mở lại mà khách chưa nhắn thêm, thì là nội dung yêu cầu (mở lại: tính từ lần cập nhật gần nhất).
 */
export function waitingMessage(ticket: SupportTicket): { text: string; at: string } {
  const answered = ticket.replies.findLastIndex((reply) => reply.authorRole === 'systemSupporter')
  if (answered === -1) return { text: ticket.description, at: ticket.createdAt }
  return ticket.replies[answered + 1] ?? { text: ticket.description, at: ticket.updatedAt }
}

/** Các yêu cầu đang chờ người xem, chờ lâu nhất đứng trước — hàng chờ ở cột phải của `/ho-tro`. */
export function longestWaiting(tickets: readonly SupportTicket[]): SupportTicket[] {
  return tickets
    .filter((ticket) => ticketTurn(ticket) === 'support')
    .toSorted((a, b) => Date.parse(waitingMessage(a).at) - Date.parse(waitingMessage(b).at))
}

/** Đã chờ bao lâu, theo đơn vị lớn nhất còn đủ một: phút (ít nhất 1), giờ, ngày. */
export function waitedFor(since: string, now: number): { unit: 'minutes' | 'hours' | 'days'; count: number } {
  const minutes = Math.max(1, Math.floor((now - Date.parse(since)) / 60_000))
  if (minutes < 60) return { unit: 'minutes', count: minutes }
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? { unit: 'hours', count: hours } : { unit: 'days', count: Math.floor(hours / 24) }
}

/** Mã người đọc thấy: mã backend cấp (`TCK-…`) khi có, không thì mã của kho mẫu (`TKT-NNN`). */
export function ticketLabel(ticket: SupportTicket): string {
  return ticket.code ?? ticket.id
}

/**
 * Công ty có yêu cầu, theo tên — bộ lọc và cột Công ty của `/ho-tro` khi tên công ty đi kèm yêu cầu (backend) thay cho danh bạ công ty
 * của kho mẫu. Yêu cầu không thuộc công ty nào (người gửi là tài khoản nền tảng) không thêm công ty.
 */
export function ticketCompanies(tickets: readonly SupportTicket[]): { id: string; name: string }[] {
  const names = new Map<string, string>()
  for (const ticket of tickets) {
    if (ticket.companyId !== '' && !names.has(ticket.companyId)) names.set(ticket.companyId, ticket.companyName ?? ticket.companyId)
  }
  return [...names].map(([id, name]) => ({ id, name })).toSorted((a, b) => a.name.localeCompare(b.name, 'vi'))
}
