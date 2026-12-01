import { ArrowRight, MapPin } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { canOpenRoute } from '@/app/route-access'
import { Button } from '@/components/ui/Button'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { AssistantLink } from './assistant-api'
import { openableLinks } from './assistant-links'
import type { AssistantEntry } from './assistant-session'
import { answerBlocks, type AnswerBlock } from './assistant-text'
import { AssistantActionCard } from './AssistantActionCard'
import { ACTION, CHAT_TOUCH } from './AssistantChips'
import { AssistantFeedback } from './AssistantFeedback'
import { ProposalCard } from './AssistantProposalCard'

type AiEntry = Extract<AssistantEntry, { kind: 'ai' }>

/** Dòng "Bạn đang ở màn …" thay chip của màn đang mở: cùng chiều cao và cỡ chữ với chip để hàng không nhảy, nhưng không viền, không bóng — không giống nút bấm. */
const HERE = cn('inline-flex min-h-8 items-center gap-2 px-3 text-small font-medium text-ink-3 [&_svg]:size-4 [&_svg]:shrink-0', 'pointer-coarse:min-h-12 in-[.assistant-touch]:min-h-14', CHAT_TOUCH)

function Block({ block }: { block: AnswerBlock }) {
  if (block.kind === 'paragraph') return <p className="m-0 whitespace-pre-line">{block.text}</p>
  const List = block.kind === 'bullets' ? 'ul' : 'ol'
  return (
    <List className={cn('m-0 flex flex-col gap-1 pl-5', block.kind === 'bullets' ? 'list-disc' : 'list-decimal')}>
      {block.items.map((item, index) => <li key={index}>{item}</li>)}
    </List>
  )
}

/**
 * Chữ của một câu trả lời của mô hình, vẽ bằng phần tử thường (`answerBlocks`: đoạn, gạch đầu dòng, bước — không bao giờ HTML của mô hình). Dùng chung cho câu
 * trả lời mới (`AiAnswer`) và chữ nạp lại sau khi tải trang (`restored` ở `AssistantLog`), nên hai nơi vẽ giống hệt nhau.
 */
export function AnswerText({ text }: { text: string }) {
  return <>{answerBlocks(text).map((block, index) => <Block key={index} block={block} />)}</>
}

/**
 * Liên kết máy chủ gợi ý dưới một câu trả lời (của mô hình hay bản tin): chỉ giữ đường dẫn trong app mà người xem mở được (bảng route thật
 * và quyền của vai trò — `openableLinks`, `canOpenRoute`); không còn liên kết nào thì không vẽ gì. Liên kết tới đúng màn đang mở (`to` bằng
 * đường dẫn cộng query bây giờ) không phải liên kết — bấm vào cũng không đi đâu — mà là dòng chữ "Bạn đang ở màn …" mang `aria-current="page"`.
 * So cả query: ở `/kho?chuyen=42` (phiên đang tải) liên kết `/kho` (danh sách chuyến) là màn khác nên vẫn là liên kết. Liên kết có neo (`#`)
 * không bao giờ bằng nên luôn là liên kết thường. Câu trả lời của mô hình và bản tin dùng chung.
 *
 * Khung trò chuyện là `role="log"` (`aria-live="polite"`) nên mỗi lần đổi màn, chip ↔ dòng "Bạn đang ở màn …" của mọi câu trả lời cũ sẽ được đọc
 * lên. `isLast`: chỉ câu trả lời cuối được đọc; nhóm liên kết của câu cũ là `aria-live="off"`.
 */
export function AnswerLinks({ links, isLast, onNavigate }: { links: readonly AssistantLink[]; isLast: boolean; onNavigate?: () => void }) {
  const t = useT()
  const role = useAuthSafe()?.user?.role
  const { pathname, search } = useLocation()
  const here = pathname + search
  const openable = openableLinks(links, (to) => canOpenRoute(to, (permission) => can(role, permission)))
  if (openable.length === 0) return null
  return (
    <div role="group" aria-label={t('assistant.ai.links')} aria-live={isLast ? undefined : 'off'} className="flex flex-wrap gap-2 pt-1">
      {openable.map((link) => link.to === here ? (
        <span key={link.to} aria-current="page" className={HERE}>
          <MapPin aria-hidden />
          {t('assistant.ai.linkHere', { label: link.label })}
        </span>
      ) : (
        <Button key={link.to} asChild variant="secondary" size="sm" className={ACTION}>
          <Link to={link.to} onClick={onNavigate}>
            {link.label}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      ))}
    </div>
  )
}

/**
 * Câu trả lời của mô hình. Chữ vẽ bằng phần tử thường (`answerBlocks`), không bao giờ là HTML của mô hình; liên kết qua `AnswerLinks`.
 * Trợ lý hỏi có chuyển cho đội hỗ trợ không thì lượt cuối có hai nút trả lời, bấm là gửi câu đó như người dùng gõ; yêu cầu hỗ trợ đã tạo
 * thì có một dòng kèm mã. Máy chủ soạn thẻ đề xuất (`proposal`) thì thẻ nằm giữa chữ và liên kết — thẻ đưa yêu cầu vào chuyến (`ProposalCard`) hay thẻ một việc (`AssistantActionCard`): `onLeave` đóng khung dưới
 * 768 px trước khi Lumo mở chuyến, `onProposalAct` đưa focus vào vùng trò chuyện sau khi bấm một nút của thẻ. Cuối bong bóng là hai nút đánh giá (`AssistantFeedback`, chỉ khi câu có
 * mã của máy chủ); `onFeedbackGone` đưa focus vào vùng trò chuyện khi máy chủ tắt đánh giá và nút đang có focus biến mất.
 * Lệnh giao diện (`uiActions`) chưa dùng ở đây.
 */
export function AiAnswer({ entry, isLast, pending, onAsk, onNavigate, onLeave, onProposalAct, onFeedbackGone }: {
  entry: AiEntry
  isLast: boolean
  pending: boolean
  onAsk: (question: string) => void
  onNavigate?: () => void
  onLeave?: () => void
  onProposalAct?: () => void
  onFeedbackGone?: () => void
}) {
  const t = useT()
  const { offered, ticketCode } = entry.handoff

  return (
    <div className="flex flex-col gap-2">
      <AnswerText text={entry.text} />
      {ticketCode !== null ? <p className="m-0 font-medium">{t('assistant.ai.ticket', { code: ticketCode })}</p> : null}
      {entry.proposal === null ? null : entry.proposal.type === 'ASSIGN_REQUIREMENTS' ? (
        <ProposalCard entryId={entry.id} proposal={entry.proposal} run={entry.run} preparedAt={entry.preparedAt} onNavigate={onNavigate} onLeave={onLeave} onAct={onProposalAct} />
      ) : (
        <AssistantActionCard entryId={entry.id} card={entry.proposal} run={entry.run} preparedAt={entry.preparedAt} onNavigate={onNavigate} onLeave={onLeave} onAct={onProposalAct} />
      )}
      <AnswerLinks links={entry.links} isLast={isLast} onNavigate={onNavigate} />
      {offered && ticketCode === null && isLast ? (
        <div role="group" aria-label={t('assistant.ai.handoffQuestion')} className="flex flex-wrap gap-2 pt-1">
          <Button type="button" variant="secondary" size="sm" disabled={pending} className={ACTION} onClick={() => onAsk(t('assistant.ai.handoffYesMessage'))}>
            {t('assistant.ai.handoffYes')}
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={pending} className={ACTION} onClick={() => onAsk(t('assistant.ai.handoffNoMessage'))}>
            {t('assistant.ai.handoffNo')}
          </Button>
        </div>
      ) : null}
      <AssistantFeedback entry={entry} onGone={onFeedbackGone} />
    </div>
  )
}
