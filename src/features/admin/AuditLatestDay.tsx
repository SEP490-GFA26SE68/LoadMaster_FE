import { CalendarClock } from 'lucide-react'
import { fieldBoxClass, focusClass } from '@/components/ui/field-styles'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { LatestAuditDay } from './audit-summary'

/**
 * Công tắc lọc về ngày gần nhất có ghi nhận, đứng cạnh nút khoảng ngày của Nhật ký: "Ngày 14/09/2026 · 28 sự kiện". Số đếm trên cả nhật
 * ký, không theo bộ lọc. Bấm thì khoảng ngày về đúng ngày đó, bấm lại thì bỏ.
 */
export function AuditLatestDay({ day, pressed, onPress }: { day: LatestAuditDay; pressed: boolean; onPress: () => void }) {
  const t = useT()
  const format = useFormat()
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={t('audit.log.latestDayHint')}
      onClick={onPress}
      className={cn(
        'flex h-10 flex-none cursor-pointer items-center gap-2 px-3 whitespace-nowrap',
        fieldBoxClass(false),
        focusClass,
        'focus-visible:outline-none',
        pressed && 'border-cyan-300 bg-cyan-50 text-cyan-800',
      )}
    >
      <CalendarClock aria-hidden className="size-4 flex-none" strokeWidth={1.5} />
      {/* Ngày `YYYY-MM-DD` là nửa đêm giờ máy để `format.date` in đúng ngày ở mọi múi giờ */}
      {t('audit.log.latestDay', { date: format.date(new Date(`${day.date}T00:00:00`)), events: t('audit.log.count', { count: day.count }) })}
    </button>
  )
}
