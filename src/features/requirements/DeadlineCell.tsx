import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { deadlineNote } from './deadline-note'

/**
 * Ô "Hạn giao" của bảng yêu cầu giao, dùng cho cả bản kho mẫu lẫn bản máy chủ: ngày giờ, và một dòng "còn 5 giờ" (hổ phách) / "quá hạn
 * 2 giờ" (đỏ) khi yêu cầu chưa giao (`delivered` sai) mà hạn đã gần hoặc đã qua.
 */
export function DeadlineCell({ deadline, delivered, nowMs }: { deadline: string; delivered: boolean; nowMs: number }) {
  const t = useT()
  const format = useFormat()
  const note = deadlineNote(deadline, { delivered, nowMs })
  return (
    <span className="flex flex-col text-caption">
      <span className="font-mono text-ink-1 tabular-nums">{format.date(deadline)} <span className="text-ink-3">{format.time(deadline)}</span></span>
      {note ? (
        <span className={cn('font-medium', note.tone === 'late' ? 'text-danger' : 'text-warning')}>
          {t(`requirements.deadlineNote.${note.tone}`, { duration: t(`requirements.deadlineNote.${note.unit}`, { count: note.count }) })}
        </span>
      ) : null}
    </span>
  )
}
