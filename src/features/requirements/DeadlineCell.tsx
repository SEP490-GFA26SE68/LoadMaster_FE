import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { DEADLINE_TICKS, deadlineCloseness, deadlineNote, type DeadlineNote } from './deadline-note'

const TEXT: Record<DeadlineNote['tone'], string> = { ahead: 'text-ink-3', soon: 'font-semibold text-warning', late: 'font-semibold text-danger' }
const TICK: Record<DeadlineNote['tone'], string> = { ahead: 'bg-n-500', soon: 'bg-amber-500', late: 'bg-danger' }

/** Bảy vạch là bảy ngày trước hạn: lướt dọc cột là thấy dòng nào sắp tới hạn. Chữ bên cạnh nói cùng điều đó. */
function DeadlineTicks({ filled, tone }: { filled: number; tone: DeadlineNote['tone'] }) {
  return (
    <span aria-hidden data-filled={filled} className="flex shrink-0 items-center gap-0.5">
      {Array.from({ length: DEADLINE_TICKS }, (_, index) => (
        <span key={index} className={cn('h-2.5 w-0.5 rounded-full', index < filled ? TICK[tone] : 'bg-border')} />
      ))}
    </span>
  )
}

/**
 * Ô "Hạn giao" của bảng yêu cầu giao, dùng cho cả bản kho mẫu lẫn bản máy chủ: ngày giờ, và khi yêu cầu chưa giao (`delivered` sai) mà
 * hạn còn dưới một tuần thì thêm vạch nhắc hạn kèm "còn 3 ngày" (xám), "còn 5 giờ" (hổ phách) hay "quá hạn 2 giờ" (đỏ).
 */
export function DeadlineCell({ deadline, delivered, nowMs }: { deadline: string; delivered: boolean; nowMs: number }) {
  const t = useT()
  const format = useFormat()
  const note = deadlineNote(deadline, { delivered, nowMs })
  return (
    <span className="flex flex-col text-caption">
      <span className="font-mono text-ink-1 tabular-nums">{format.date(deadline)} <span className="text-ink-3">{format.time(deadline)}</span></span>
      {note ? (
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <DeadlineTicks filled={deadlineCloseness(deadline, nowMs)} tone={note.tone} />
          <span className={TEXT[note.tone]}>
            {t(`requirements.deadlineNote.${note.tone === 'late' ? 'late' : 'soon'}`, { duration: t(`requirements.deadlineNote.${note.unit}`, { count: note.count }) })}
          </span>
        </span>
      ) : null}
    </span>
  )
}
