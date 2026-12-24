import { Badge } from '@/components/ui/Badge'
import type { Formatter } from '@/lib/format'
import { useFormat, useT, type TFunction } from '@/lib/i18n'

/** "3 giờ 20 phút" · "45 phút" — thời gian cả tuyến, phút nguyên. */
function durationLabel(totalMinutes: number, t: TFunction, format: Formatter): string {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = format.integer(totalMinutes % 60)
  return hours === 0 ? t('trips.routePlan.minutes', { minutes }) : t('trips.routePlan.duration', { hours: format.integer(hours), minutes })
}

/**
 * Tóm tắt tuyến của đúng thứ tự đang lưu, đứng ở đầu khối thứ tự điểm giao (FE-4b-09, D-76): quãng đường, thời gian, số điểm trễ hạn dự
 * kiến — cho thứ tự giữ nguyên, tự sắp hay tối ưu tuyến đều như nhau. Kho mẫu kèm **MOCK RESULT**. Nơi gọi chỉ dựng khi có số: chưa
 * tính được thì không vẽ, không điền 0.
 */
export function RoutePlanBar({ totalKm, totalMinutes, rests, late = 0, isMockResult = false }: {
  totalKm: number
  totalMinutes: number
  /** Giờ nghỉ bắt buộc đã gồm trong thời gian trên; chỉ có khi tuyến có chặng dài phải nghỉ (FE-BL-04). */
  rests?: { count: number; minutes: number }
  late?: number
  isMockResult?: boolean
}) {
  const t = useT()
  const format = useFormat()
  return (
    <p className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5 text-small text-ink-2">
      {isMockResult ? <Badge shape="tag" tone="mock">MOCK RESULT</Badge> : null}
      <span className="tabular-nums">{t('trips.routePlan.summary', { km: format.decimal(totalKm), duration: durationLabel(totalMinutes, t, format) })}</span>
      {rests ? <span className="tabular-nums text-ink-3">{t('trips.routePlan.rests', { count: rests.count, duration: durationLabel(rests.minutes, t, format) })}</span> : null}
      {late > 0 ? <Badge shape="tag" tone="danger">{t('trips.routePlan.late', { count: late })}</Badge> : null}
    </p>
  )
}
