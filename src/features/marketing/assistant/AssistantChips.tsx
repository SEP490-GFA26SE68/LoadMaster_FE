import { MessageSquareText, Sparkles } from 'lucide-react'
import { LUMO_NAME } from '@/components/brand/Lumo'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { TopicId } from './assistant-kb'

/** Cỡ chữ của khung chat trên máy cảm ứng và trong bản cảm ứng của màn kho, tài xế (`.assistant-touch`): 16 px. Nút cao 48 px trên máy cảm ứng, 56 px ở bản cảm ứng. */
export const CHAT_TOUCH = 'pointer-coarse:text-body-lg in-[.assistant-touch]:text-body-lg'

/** Nút hành động nhỏ trong câu trả lời (liên kết, hai nút trả lời, nút của thẻ đề xuất): 32 px, cao 48 px trên máy cảm ứng và 56 px ở bản cảm ứng. */
export const ACTION = cn('pointer-coarse:h-12 in-[.assistant-touch]:h-14', CHAT_TOUCH)

/**
 * Một nút gợi ý: câu hỏi ngắn hay mức chọn nhanh. Bo 10 px như nút (không dạng viên thuốc), chữ xuống dòng được. `pressed`: chip là một lựa chọn (như hàng lý do của
 * đánh giá) — mang `aria-pressed`, đang chọn thì viền đậm và nền nhạt; vắng thì chip là nút thường.
 */
export function Chip({ children, onClick, disabled, pressed }: { children: ReactNode; onClick: () => void; disabled?: boolean; pressed?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className={cn(
        'inline-flex min-h-9 items-center rounded-md border border-cyan-200 bg-bg px-3 py-1.5 text-left text-small font-medium text-primary',
        pressed && 'border-primary bg-primary-bg',
        'transition-colors duration-(--dur-fast) hover:bg-primary-bg disabled:cursor-not-allowed disabled:border-border disabled:text-text-disabled',
        'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        'pointer-coarse:min-h-12 in-[.assistant-touch]:min-h-14',
        CHAT_TOUCH,
      )}
    >
      {children}
    </button>
  )
}

/** Hàng câu hỏi gợi ý: bấm là hỏi đúng chủ đề đó. */
export function TopicChips({ label, topics, onAsk, disabled }: {
  label: string
  topics: readonly TopicId[]
  onAsk: (question: string, topicId: TopicId) => void
  disabled?: boolean
}) {
  const t = useT()
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {topics.map((id) => {
        const question = t(`assistant.topics.${id}.chip`)
        return (
          <Chip key={id} disabled={disabled} onClick={() => onAsk(question, id)}>
            {question}
          </Chip>
        )
      })}
    </div>
  )
}

/**
 * "Chưa đúng ý? Hỏi đội LoadMaster" (sau câu trả lời) hay "Gửi câu hỏi cho đội LoadMaster" (`strong`, khi không có câu trả lời; `plain`
 * khi cạnh nó đã có "Chưa đúng ý? Hỏi Lumo chi tiết" — hai nút cùng mở đầu "Chưa đúng ý?" thì khó phân biệt).
 */
export function HandoffButton({ onHandoff, strong = false, plain = false }: { onHandoff: () => void; strong?: boolean; plain?: boolean }) {
  const t = useT()
  return (
    <Button
      type="button"
      variant={strong ? 'secondary' : 'ghost'}
      size="sm"
      onClick={onHandoff}
      // Chữ dài (bản tiếng Anh ở 390 px) xuống dòng thay vì tràn khỏi bong bóng
      className={cn(
        'h-auto min-h-8 max-w-full shrink self-start py-1 text-left whitespace-normal',
        !strong && 'px-2 text-primary hover:text-primary-hover',
        'pointer-coarse:min-h-12 in-[.assistant-touch]:min-h-14',
        CHAT_TOUCH,
      )}
    >
      <MessageSquareText aria-hidden />
      {t(strong || plain ? 'assistant.handoff.ask' : 'assistant.handoff.notRight')}
    </Button>
  )
}

/** "Chưa đúng ý? Hỏi Lumo chi tiết" dưới câu soạn sẵn: nút phụ, gửi lại đúng câu khách đã hỏi cho mô hình. */
export function EscalateButton({ question, topicId, onEscalate, disabled }: {
  question: string
  topicId: TopicId
  onEscalate: (question: string, topicId: TopicId) => void
  disabled?: boolean
}) {
  const t = useT()
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={() => onEscalate(question, topicId)}
      disabled={disabled}
      className={cn('self-start', 'pointer-coarse:h-12 in-[.assistant-touch]:h-14', CHAT_TOUCH)}
    >
      <Sparkles aria-hidden />
      {t('assistant.escalate', { name: LUMO_NAME })}
    </Button>
  )
}
