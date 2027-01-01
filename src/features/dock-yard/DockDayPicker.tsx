import { ChevronLeft, ChevronRight } from 'lucide-react'
import { SKY_FOCUS } from '@/components/sky-focus'
import { TOUCH_CONTROL, TOUCH_ICON_BUTTON } from '@/components/touch-control'
import { Button } from '@/components/ui/Button'
import { DateInput } from '@/components/ui/TemporalInput'
import { useT } from '@/lib/i18n'
import { addDays } from '@/lib/mock-db'
import { cn } from '@/lib/utils'

/**
 * Chọn ngày của sân, trên dải trời: hôm trước · ô ngày · hôm sau · Hôm nay. Ô đang gõ dở (chữ chưa thành ngày) không đổi sân. Điện thoại:
 * ô ngày giãn giữa hai nút, "Hôm nay" xuống hàng hai và chỉ hiện khi đang xem ngày khác (bấm bằng bàn phím thì còn đó tới khi rời đi, để
 * con trỏ không rơi mất).
 */
export function DockDayPicker({ day, today, onChange }: { day: string; today: string; onChange: (day: string) => void }) {
  const t = useT()
  const arrow = cn(SKY_FOCUS, 'size-10', TOUCH_ICON_BUTTON)
  return (
    <div role="group" aria-label={t('dockYard.day.group')} className="grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:w-auto">
      <Button variant="glass" size="icon" className={arrow} aria-label={t('dockYard.day.previous')} title={t('dockYard.day.previous')} onClick={() => onChange(addDays(day, -1))}>
        <ChevronLeft aria-hidden strokeWidth={1.5} />
      </Button>
      <DateInput
        value={day}
        onChange={(next) => {
          if (next !== '' && next !== day) onChange(next)
        }}
        aria-label={t('dockYard.day.label')}
        className={cn('w-full sm:w-40 sm:pointer-coarse:w-48', TOUCH_CONTROL)}
      />
      <Button variant="glass" size="icon" className={arrow} aria-label={t('dockYard.day.next')} title={t('dockYard.day.next')} onClick={() => onChange(addDays(day, 1))}>
        <ChevronRight aria-hidden strokeWidth={1.5} />
      </Button>
      <Button variant="glass" className={cn(SKY_FOCUS, TOUCH_CONTROL, 'max-sm:col-span-3', day === today && 'max-sm:not-focus-visible:hidden')} aria-pressed={day === today} onClick={() => onChange(today)}>
        {t('dockYard.day.today')}
      </Button>
    </div>
  )
}
