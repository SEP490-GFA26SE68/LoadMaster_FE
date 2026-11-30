import { ThumbsDown, ThumbsUp, type LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { RATING_REASONS } from './assistant-feedback'
import type { AssistantEntry } from './assistant-session'
import { ACTION, CHAT_TOUCH, Chip } from './AssistantChips'
import { useReplyFeedback } from './useReplyFeedback'

type AiEntry = Extract<AssistantEntry, { kind: 'ai' }>

/** Nút icon vuông 32 px, 48 px trên máy cảm ứng, 56 px ở bản cảm ứng; đang chọn thì nền nhạt và icon đặc. */
const ICON = cn(ACTION, 'w-8 px-0 pointer-coarse:w-12 in-[.assistant-touch]:w-14 aria-pressed:bg-primary-bg aria-pressed:text-primary aria-pressed:[&_svg]:fill-current')

function RateButton({ label, icon: Icon, pressed, onClick }: { label: string; icon: LucideIcon; pressed: boolean; onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" size="sm" aria-pressed={pressed} aria-label={label} title={label} className={ICON} onClick={onClick}>
      <Icon aria-hidden />
    </Button>
  )
}

/**
 * Đánh giá câu trả lời của mô hình, ở cuối bong bóng của nó: hai nút icon "hữu ích" / "chưa tốt" (`aria-pressed`) — bấm là gửi ngay (`useReplyFeedback`). "Chưa tốt" mở hàng lý do
 * (Sai · Thiếu thông tin · Khó hiểu · Khác, lựa chọn một); chọn lý do thì gửi lại kèm nó. Đổi ý được. Lời đánh giá chưa gửi được thì nút về như trước và một dòng nhỏ ở vùng `status`,
 * không toast. Không có mã câu trả lời (máy chủ cũ) hay máy chủ chưa bật tính năng (503, `feedbackOff`) thì không vẽ gì; lúc nút đang có focus bị ẩn đi, `onGone` đưa focus vào vùng trò
 * chuyện để Esc vẫn đóng khung (như các nút gợi ý của `AssistantLog`).
 */
export function AssistantFeedback({ entry, onGone }: { entry: AiEntry; onGone?: () => void }) {
  const t = useT()
  const { shown, choice, failed, up, down, reason } = useReplyFeedback(entry)
  const wasShown = useRef(shown)

  useEffect(() => {
    if (wasShown.current && !shown && document.activeElement === document.body) onGone?.()
    wasShown.current = shown
  }, [shown, onGone])

  if (!shown) return null
  return (
    <div className="flex flex-col gap-2 pt-1">
      <div role="group" aria-label={t('assistant.feedback.label')} className="flex flex-wrap items-center gap-1">
        <RateButton label={t('assistant.feedback.up')} icon={ThumbsUp} pressed={choice?.rating === 'UP'} onClick={up} />
        <RateButton label={t('assistant.feedback.down')} icon={ThumbsDown} pressed={choice?.rating === 'DOWN'} onClick={down} />
        {failed ? <p role="status" className={cn('m-0 ps-1 text-small text-ink-3', CHAT_TOUCH)}>{t('assistant.feedback.failed')}</p> : null}
      </div>
      {choice?.rating === 'DOWN' ? (
        <div role="group" aria-label={t('assistant.feedback.reasonLabel')} className="flex flex-wrap gap-2">
          {RATING_REASONS.map((value) => (
            <Chip key={value} pressed={choice.reason === value} onClick={() => reason(value)}>
              {t(`assistant.feedback.reasons.${value}`)}
            </Chip>
          ))}
        </div>
      ) : null}
    </div>
  )
}
