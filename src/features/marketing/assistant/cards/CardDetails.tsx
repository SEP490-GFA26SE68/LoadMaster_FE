import { useFormat, useT, type TFunction } from '@/lib/i18n'
import type { Formatter } from '@/lib/format'
import { cn } from '@/lib/utils'
import { deadlineIso } from '../assistant-proposal'
import { CHAT_TOUCH } from '../AssistantChips'
import type { CardDetail, RouteObjective } from './card-types'

/**
 * Giá trị một dòng chi tiết bằng chữ của app, số qua bộ định dạng của app (`useFormat`: dấu thập phân và dấu nghìn theo ngôn ngữ). Giá trị đã được `actionCardOf` kiểm dạng nên `Number(value)` luôn đọc
 * được, mục tiêu luôn là mục tiêu đã biết, giờ xuất phát luôn đọc được.
 */
function valueOf({ code, value }: CardDetail, t: TFunction, format: Formatter): string {
  switch (code) {
    case 'OPTION':
    case 'VEHICLE':
    case 'DRIVER':
      return value
    case 'OBJECTIVE':
      return t(`assistant.card.objectives.${value as RouteObjective}`)
    case 'DISTANCE_KM':
      return t('assistant.card.units.km', { value: format.decimal(Number(value)) })
    case 'DURATION_MIN':
      return t('assistant.card.units.minutes', { value: format.integer(Number(value)) })
    case 'VOLUME_PERCENT':
      return format.percent(Number(value))
    case 'STOPS':
    case 'LATE_STOPS':
      return t('trips.backend.stopCount', { count: Number(value) })
    case 'PACKAGES':
    case 'PLACED':
    case 'UNPLACED':
    case 'REHANDLING':
      return t('common.packageCount', { count: Number(value) })
    case 'DEPARTURE': {
      const iso = deadlineIso(value)
      return iso === null ? value : t('assistant.card.units.dateTime', { time: format.time(iso), date: format.date(iso) })
    }
  }
}

/** Các dòng chi tiết của thẻ một việc: nhãn và giá trị, theo thứ tự máy chủ gửi. Không có dòng nào thì không vẽ gì. */
export function CardDetails({ details }: { details: readonly CardDetail[] }) {
  const t = useT()
  const format = useFormat()
  if (details.length === 0) return null
  return (
    <dl className={cn('m-0 mt-2 flex flex-col gap-1 text-small', CHAT_TOUCH)}>
      {details.map((detail) => (
        <div key={detail.code} className="flex flex-wrap gap-x-2">
          <dt className="text-ink-3">{t(`assistant.card.details.${detail.code}`)}</dt>
          {/* `min-w-0`: `break-words` không co một phần tử flex dưới độ rộng của một chữ liền dài 200 ký tự */}
          <dd className="m-0 min-w-0 break-words font-medium text-ink-strong tabular-nums">{valueOf(detail, t, format)}</dd>
        </div>
      ))}
    </dl>
  )
}
