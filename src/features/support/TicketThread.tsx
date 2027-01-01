import { Reply } from 'lucide-react'
import { useFormat, useT } from '@/lib/i18n'
import type { SupportTicket } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import { ChatBubble, ChatText } from './ChatBubble'
import { ReplyForm } from './ReplyForm'
import { SupportImages } from './SupportImagePicker'
import { TicketKindBadge, TicketStatusBadge } from './TicketBadges'
import { ticketLabel, ticketTurn } from './ticket-view'
import { TrialUnlockBox } from './TrialUnlockBox'
import { SUPPORT_SOURCE } from './useSupportQuery'

/** Dòng cuối cuộc trao đổi: chưa ai trả lời, hoặc (với đội hỗ trợ) tin cuối là của khách. Không còn gì phải nói thì không có dòng nào. */
function TurnLine({ ticket, viewerIsSupport }: { ticket: SupportTicket; viewerIsSupport: boolean }) {
  const t = useT()
  const waiting = viewerIsSupport && ticketTurn(ticket) === 'support'
  const unanswered = ticket.replies.length === 0
  const lastIsRequester = ticket.replies.at(-1)?.authorRole !== 'systemSupporter'
  if (!unanswered && !(waiting && lastIsRequester)) return null
  return (
    <p className={cn('m-0 flex items-center justify-center gap-1.5 text-center text-small pointer-coarse:text-body', waiting ? 'font-medium text-warning' : 'text-ink-3')}>
      {waiting ? <Reply aria-hidden className="size-4 flex-none" strokeWidth={1.75} /> : null}
      <span>{t(unanswered ? 'support.thread.noReplies' : 'support.thread.requesterWaiting')}</span>
    </p>
  )
}

/** Các tin của cuộc trao đổi, tin cũ ở trên: nội dung yêu cầu là tin đầu, rồi ghi chú của đội hỗ trợ (nếu có) và các lần trả lời. */
function Conversation({ ticket, viewerIsSupport }: { ticket: SupportTicket; viewerIsSupport: boolean }) {
  const t = useT()
  const format = useFormat()
  const when = (iso: string) => `${format.date(iso)} ${format.time(iso)}`
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-app p-3">
      <section aria-label={t('support.thread.body')}>
        <ChatBubble own={!viewerIsSupport} staff={false} name={ticket.senderName} head={ticket.senderName} at={ticket.createdAt} time={when(ticket.createdAt)}>
          <ChatText>{ticket.description}</ChatText>
          <SupportImages images={ticket.attachments} />
        </ChatBubble>
      </section>
      {ticket.resolutionNote === undefined ? null : (
        <section aria-label={t('support.thread.supportNote')}>
          <ChatBubble own={viewerIsSupport} staff name="" head={t('support.thread.supportNote')}>
            <ChatText>{ticket.resolutionNote}</ChatText>
          </ChatBubble>
        </section>
      )}
      {SUPPORT_SOURCE.replies ? (
        <section aria-label={t('support.thread.replies')} className="flex flex-col gap-3">
          {ticket.replies.length === 0 ? null : (
            <ol className="m-0 flex list-none flex-col gap-3 p-0">
              {ticket.replies.map((reply) => {
                const staff = reply.authorRole === 'systemSupporter'
                return (
                  <li key={`${reply.at}-${reply.authorId}`}>
                    <ChatBubble
                      own={staff === viewerIsSupport}
                      staff={staff}
                      name={reply.authorName}
                      head={t('support.thread.author', { name: reply.authorName, role: t(`roles.${reply.authorRole}`) })}
                      at={reply.at}
                      time={when(reply.at)}
                    >
                      <ChatText>{reply.text}</ChatText>
                      <SupportImages images={reply.images} />
                    </ChatBubble>
                  </li>
                )
              })}
            </ol>
          )}
          <TurnLine ticket={ticket} viewerIsSupport={viewerIsSupport} />
        </section>
      ) : null}
    </div>
  )
}

/** Yêu cầu đã đóng: một câu nói vì sao không còn ô trả lời. */
function ClosedNote({ viewerIsSupport }: { viewerIsSupport: boolean }) {
  const t = useT()
  return (
    <div className="flex flex-col gap-1 rounded-md border border-n-300 bg-n-100 px-3.5 py-2.5">
      {viewerIsSupport ? (
        <p className="m-0 text-small text-ink-2 pointer-coarse:text-body">{t('support.thread.closedSupport')}</p>
      ) : (
        <>
          <p className="m-0 text-small font-medium text-ink-2 pointer-coarse:text-body">{t('support.thread.closed')}</p>
          <p className="m-0 text-caption text-ink-3">{t('support.thread.closedHint')}</p>
        </>
      )}
    </div>
  )
}

/**
 * Cuộc trao đổi của một yêu cầu hỗ trợ (FE-8-07), dùng chung cho hộp thoại của người dùng công ty và màn `/ho-tro`: tiêu đề, loại,
 * trạng thái, rồi cuộc trò chuyện (`ChatBubble`: tin của người xem ở bên phải, tin của đội hỗ trợ nền cyan đậm) và ô trả lời. Yêu cầu đã
 * đóng không có ô trả lời mà có một câu nói lý do. Nối backend: trao đổi đọc từ máy chủ; `resolutionNote` là chữ thường thì hiện như một
 * tin của đội hỗ trợ, phía trên các lần trả lời.
 */
export function TicketThread({ ticket, viewerIsSupport, onReply, onUnlockTrial, pending }: {
  ticket: SupportTicket
  viewerIsSupport: boolean
  onReply: (text: string, images: string[]) => Promise<void>
  onUnlockTrial?: (staffNote?: string) => Promise<void>
  pending: boolean
}) {
  const t = useT()
  const showUnlockAction =
    SUPPORT_SOURCE.trialUnlock &&
    viewerIsSupport &&
    ticket.kind === 'TRIAL_ACCOUNT_UNLOCK' &&
    ticket.status !== 'RESOLVED' &&
    ticket.status !== 'CLOSED'

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Đội hỗ trợ đọc và đổi trạng thái ở ô chọn ngay trên cuộc trao đổi */}
          {viewerIsSupport ? null : <TicketStatusBadge status={ticket.status} />}
          <TicketKindBadge kind={ticket.kind} />
          <span className="font-mono text-caption text-ink-3">{ticketLabel(ticket)}</span>
        </div>
        <h3 className="m-0 font-display text-h3 leading-6 font-semibold text-ink-strong pointer-coarse:text-body-lg">{ticket.title}</h3>
        {ticket.status === 'IN_PROGRESS' && ticket.assignedToName ? (
          <p className="m-0 text-caption font-medium text-cyan-700">{t('support.thread.assignedTo', { name: ticket.assignedToName })}</p>
        ) : null}
      </div>

      {showUnlockAction ? <TrialUnlockBox onUnlock={onUnlockTrial} pending={pending} /> : null}
      <Conversation ticket={ticket} viewerIsSupport={viewerIsSupport} />

      {!SUPPORT_SOURCE.replies ? (
        <p className="m-0 text-small text-ink-2 pointer-coarse:text-body">{t('support.thread.statusOnly')}</p>
      ) : ticket.status === 'CLOSED' ? (
        <ClosedNote viewerIsSupport={viewerIsSupport} />
      ) : viewerIsSupport && ticket.lockedByOther ? (
        <p role="status" className="m-0 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-small text-amber-700 pointer-coarse:text-body">
          {t('support.thread.lockedByOther', { name: ticket.assignedToName ?? ticket.assignedToId ?? '' })}
        </p>
      ) : (
        <ReplyForm key={ticket.id} onReply={onReply} pending={pending} />
      )}
    </div>
  )
}
