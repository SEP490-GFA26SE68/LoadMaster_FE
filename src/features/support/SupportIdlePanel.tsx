import { ArrowRight, Check } from 'lucide-react'
import { useId, useState, type CSSProperties } from 'react'
import { useFormat, useT } from '@/lib/i18n'
import type { SupportTicket } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import { initialsOf } from '@/types/user'
import { longestWaiting, ticketLabel, ticketTurn, waitedFor, waitingMessage } from './ticket-view'
import './support.css'

/** Số yêu cầu đầu hàng hiện thành tin bấm được; phần còn lại là một câu đếm. */
const SHOWN = 3

const order = (index: number) => ({ '--support-order': index }) as CSSProperties

/** Một khách đang chờ, kèm đúng tin chưa được trả lời: bấm là mở cuộc trao đổi của người đó. */
function QueueItem({ ticket, index, now, onOpen }: { ticket: SupportTicket; index: number; now: number; onOpen: () => void }) {
  const t = useT()
  const { text, at } = waitingMessage(ticket)
  const { unit, count } = waitedFor(at, now)
  return (
    <li className="support-queue-item flex items-end gap-2.5" style={order(index + 1)}>
      <span
        aria-hidden
        data-initials={initialsOf(ticket.senderName)}
        className="grid size-9 flex-none place-items-center rounded-md border border-sky-solid-border bg-sky-solid font-display text-small font-bold text-white before:content-[attr(data-initials)]"
      />
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'group flex min-w-0 flex-1 flex-col gap-1 rounded-lg rounded-bl-[4px] bg-bg px-4 py-3 text-left',
          'transition-colors duration-(--dur-fast) ease-standard hover:bg-cyan-50 active:bg-cyan-100',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300',
        )}
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 truncate font-semibold text-ink-strong">{ticket.senderName}</span>
          <span className="flex-none text-small font-semibold text-warning tabular-nums">{t(`support.page.queue.${unit}`, { count })}</span>
        </span>
        <span className="line-clamp-2 text-body text-ink-1">{text}</span>
        <span className="flex items-center justify-between gap-3 text-small text-ink-3">
          <span className="truncate">
            {t(`support.kinds.${ticket.kind}`)} · <span className="font-mono text-caption">{ticketLabel(ticket)}</span>
          </span>
          <ArrowRight
            aria-hidden
            strokeWidth={1.75}
            className="size-4 flex-none transition-transform duration-(--dur-fast) ease-standard group-hover:translate-x-1 group-hover:text-primary motion-reduce:transition-none"
          />
        </span>
      </button>
    </li>
  )
}

/**
 * Cột phải của `/ho-tro` khi chưa mở yêu cầu nào: hàng khách đang chờ, vẽ như một cuộc trò chuyện — một tin lớn mang số yêu cầu chờ người
 * xem, rồi ba khách chờ lâu nhất để bấm mở ngay. Đọc đúng danh sách màn đã có, không gọi thêm gì. Đếm theo cả danh sách, không theo bộ lọc.
 */
export function SupportIdlePanel({ tickets, onOpen }: { tickets: readonly SupportTicket[]; onOpen: (ticket: SupportTicket) => void }) {
  const t = useT()
  const format = useFormat()
  const titleId = useId()
  const [now] = useState(() => Date.now())
  const waiting = longestWaiting(tickets)
  // Danh sách của máy chủ không kèm trao đổi: yêu cầu mình đang giữ có thể đã có tin mới mà danh sách không biết
  const holding = tickets.filter((ticket) => ticketTurn(ticket) === 'handling' && ticket.assignedToId !== undefined).length
  return (
    <section aria-labelledby={titleId} className="support-idle flex flex-col gap-5 rounded-lg p-5 text-white">
      <div
        className={cn(
          'support-queue-item relative flex items-center gap-4 rounded-xl rounded-bl-[4px] px-6 py-5',
          waiting.length > 0 ? 'bg-amber-500 text-on-primary' : 'bg-green-200 text-green-700',
        )}
        style={order(0)}
      >
        {waiting.length > 0 ? (
          <span className="font-display text-figure leading-none font-bold tabular-nums font-stretch-112%">{format.integer(waiting.length)}</span>
        ) : (
          <Check aria-hidden className="size-12 flex-none" strokeWidth={2} />
        )}
        <h2 id={titleId} className="m-0 max-w-52 font-display text-h2 leading-6 font-bold text-balance">
          {waiting.length > 0 ? t('support.page.queue.waiting', { count: waiting.length }) : t('support.page.queue.none')}
        </h2>
      </div>
      {waiting.length > 0 ? (
        <div className="flex flex-col gap-3">
          {waiting.length > 1 ? <p className="m-0 text-small text-sky-text-2">{t('support.page.queue.order')}</p> : null}
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {waiting.slice(0, SHOWN).map((ticket, index) => (
              <QueueItem key={ticket.id} ticket={ticket} index={index} now={now} onOpen={() => onOpen(ticket)} />
            ))}
          </ol>
          {waiting.length > SHOWN ? <p className="m-0 pl-11.5 text-small text-sky-text-2">{t('support.page.queue.more', { count: waiting.length - SHOWN })}</p> : null}
        </div>
      ) : null}
      <div className="flex flex-col gap-1 border-t border-border-dark pt-4 text-small text-sky-text-2">
        {holding > 0 ? <p className="m-0">{t('support.page.queue.holding', { count: holding })}</p> : null}
        <p className="m-0">{t('support.page.selectHint')}</p>
      </div>
    </section>
  )
}
