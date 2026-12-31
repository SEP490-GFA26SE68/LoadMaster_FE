import { TriangleAlert } from 'lucide-react'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { hasScheduleNotes, type VehicleSchedule } from './vehicle-schedule'
import { smallestSkipsConflicts, type VehicleSuggestions } from './vehicle-suggestion'

/** Nhiều chuyến cùng gắn một xe thì chỉ liệt kê chừng này, phần còn lại nói bằng số. */
const MAX_LISTED = 3

/** Các dòng lịch của một xe, đặt trong danh sách ghi chú của xe đó: trùng lịch là cảnh báo có biểu tượng, chưa rõ giờ là chữ thường. */
export function ScheduleNoteItems({ schedule }: { readonly schedule: VehicleSchedule | undefined }) {
  const t = useT()
  const format = useFormat()
  if (schedule === undefined) return null
  const { conflicts, unknown } = schedule
  const more = conflicts.length - MAX_LISTED
  return (
    <>
      {conflicts.slice(0, MAX_LISTED).map(({ tripCode, departureAt }) => (
        <li key={tripCode} data-schedule-conflict={tripCode} className="flex items-start gap-1.5 text-ink-2">
          <TriangleAlert aria-hidden className="mt-0.5 size-3.5 flex-none text-warning" strokeWidth={1.75} />
          <span>{t('vehicleSuggest.schedule.conflict', { tripCode, time: format.time(departureAt), date: format.date(departureAt) })}</span>
        </li>
      ))}
      {more > 0 ? <li>{t('vehicleSuggest.schedule.more', { count: more })}</li> : null}
      {unknown.length > 0 ? (
        <li data-schedule-unknown="">
          {unknown.length > MAX_LISTED
            ? t('vehicleSuggest.schedule.unknownMore', { codes: unknown.slice(0, MAX_LISTED).join(', '), count: unknown.length - MAX_LISTED })
            : t('vehicleSuggest.schedule.unknown', { codes: format.list(unknown) })}
        </li>
      ) : null}
    </>
  )
}

/** Cùng các dòng đó khi đứng riêng (thẻ Gợi ý xe, đề nghị đổi xe ở So sánh). */
export function VehicleScheduleNotes({ schedule, className }: { readonly schedule: VehicleSchedule | undefined; readonly className?: string }) {
  if (!hasScheduleNotes(schedule)) return null
  return (
    <ul className={cn('m-0 flex list-none flex-col gap-0.5 p-0 text-small text-ink-2', className)}>
      <ScheduleNoteItems schedule={schedule} />
    </ul>
  )
}

/** "Nhỏ nhất xếp thử đủ" không phải xe nhỏ nhất của kho khi xe nhỏ hơn bị trùng lịch: nói ra, để nhãn không thành sai. */
export function SmallestAmongFreeHint({ suggestions }: { readonly suggestions: VehicleSuggestions }) {
  const t = useT()
  return smallestSkipsConflicts(suggestions) ? <p className="text-small text-ink-2">{t('vehicleSuggest.schedule.smallestAmongFree')}</p> : null
}
