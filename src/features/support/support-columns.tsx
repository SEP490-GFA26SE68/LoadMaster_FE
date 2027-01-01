import { createColumnHelper } from '@tanstack/react-table'
import { createContext, use } from 'react'
import type { BaseTableFeatures, ColumnMeta } from '@/components/DataTable'
import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'
import type { SupportTicket } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import { TicketKindBadge, TicketStatusBadge } from './TicketBadges'
import { ticketLabel, ticketTurn } from './ticket-view'
import { TicketTurnMark } from './TicketTurnMark'

const helper = createColumnHelper<BaseTableFeatures, SupportTicket>()

/**
 * Tên công ty theo mã cho cột Công ty. Đi qua context chứ không vào định nghĩa cột: tên đổi mỗi lần danh sách yêu cầu đọc lại (nguồn
 * backend dựng tên từ chính các yêu cầu), và dựng lại mảng cột là gỡ rồi gắn lại mọi ô (AGENTS mục 5, Bảng dữ liệu).
 */
export const TicketCompanyNamesContext = createContext<ReadonlyMap<string, string>>(new Map())

function CompanyCell({ companyId }: { companyId: string }) {
  const names = use(TicketCompanyNamesContext)
  return <span className="line-clamp-2 whitespace-normal text-ink-1">{names.get(companyId) ?? companyId}</span>
}

/**
 * Cột bảng yêu cầu hỗ trợ (FE-8-07). Cột đầu mở bằng dấu "lượt của ai" (`TicketTurnMark`). Chỉ dựng lại khi đổi ngôn ngữ; tên công ty đọc qua `TicketCompanyNamesContext`;
 * thứ tự là thứ tự kho trả — hoạt động gần nhất trước — nên không cột nào sắp xếp. Nguồn không có mốc hoạt động (backend,
 * `activityTime` sai) thì cột cuối là lúc gửi. Cột giờ có bề rộng riêng và ghi ngày, giờ thành hai dòng: không có bề rộng thì nó chỉ còn
 * phần thừa của các cột kia và bị cắt khi khung xử lý 420 px mở ở 1.366–1.440 px.
 */
export function createTicketColumns(t: TFunction, format: Formatter, activityTime: boolean) {
  const timeOf = (ticket: SupportTicket) => (activityTime ? ticket.updatedAt : ticket.createdAt)
  return helper.columns([
    helper.display({
      id: 'ticket',
      header: t('support.page.columns.ticket'),
      meta: { width: '34%' } satisfies ColumnMeta,
      cell: (info) => {
        const ticket = info.row.original
        const turn = ticketTurn(ticket)
        return (
          <span className="flex min-w-0 items-center gap-3 whitespace-normal">
            <TicketTurnMark turn={turn} />
            <span className="flex min-w-0 flex-col items-start gap-0.5">
              <span className={cn('line-clamp-2 text-ink-strong', turn === 'support' ? 'font-semibold' : 'font-medium', turn === 'done' && 'text-ink-2')}>{ticket.title}</span>
              <span className="text-small text-ink-3"><span className="font-mono text-caption">{ticketLabel(ticket)}</span> · {ticket.senderName}</span>
            </span>
          </span>
        )
      },
    }),
    helper.display({
      id: 'company',
      header: t('support.page.columns.company'),
      meta: { width: '20%' } satisfies ColumnMeta,
      cell: (info) => <CompanyCell companyId={info.row.original.companyId} />,
    }),
    helper.display({ id: 'kind', header: t('support.page.columns.kind'), meta: { width: '110px' } satisfies ColumnMeta, cell: (info) => <TicketKindBadge kind={info.row.original.kind} /> }),
    helper.display({ id: 'status', header: t('support.page.columns.status'), meta: { width: '140px' } satisfies ColumnMeta, cell: (info) => <TicketStatusBadge status={info.row.original.status} /> }),
    helper.display({
      id: 'updated',
      header: t(activityTime ? 'support.page.columns.updated' : 'support.page.columns.sent'),
      meta: { width: '112px' } satisfies ColumnMeta,
      cell: (info) => (
        <span className="flex flex-col whitespace-nowrap tabular-nums">
          <span className="text-ink-1">{format.date(timeOf(info.row.original))}</span>
          <span className="text-small text-ink-3">{format.time(timeOf(info.row.original))}</span>
        </span>
      ),
    }),
  ])
}
