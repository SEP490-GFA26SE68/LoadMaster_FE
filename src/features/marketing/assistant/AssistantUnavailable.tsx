import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useAssistantSurface } from './assistant-surface'
import { unavailableKey, type UnavailableReason } from './assistant-unavailable'
import { CHAT_TOUCH, HandoffButton } from './AssistantChips'

type AssistantUnavailableProps = {
  readonly reason: UnavailableReason
  /** Dòng cuối của cuộc trò chuyện: chỉ dòng này có nút. */
  readonly isLast: boolean
  readonly pending: boolean
  readonly onRetry: () => void
  readonly onHandoff: () => void
}

/** Lumo nói thật là chưa trả lời được, kèm "Thử lại" (đúng câu vừa hỏi) và — ở trang công khai — lối để lại câu hỏi cho đội LoadMaster. */
export function AssistantUnavailable({ reason, isLast, pending, onRetry, onHandoff }: AssistantUnavailableProps) {
  const t = useT()
  const surface = useAssistantSurface()
  return (
    <>
      <p className="m-0">{t(unavailableKey(reason, surface))}</p>
      {isLast && !pending ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="secondary" size="sm" className={cn('pointer-coarse:h-12 in-[.assistant-touch]:h-14', CHAT_TOUCH)} onClick={onRetry}>
            <RotateCcw size={14} strokeWidth={1.5} aria-hidden />
            {t('assistant.unavailable.retry')}
          </Button>
          {surface === 'public' ? <HandoffButton strong onHandoff={onHandoff} /> : null}
        </div>
      ) : null}
    </>
  )
}
