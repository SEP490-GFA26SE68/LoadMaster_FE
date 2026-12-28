import { useFormat, useT } from '@/lib/i18n'

/**
 * Hàm đọc một mốc ISO theo ngôn ngữ đang chọn — mọi mốc giờ của màn Giám sát viết cùng một kiểu: chỉ giờ khi là hôm nay, kèm ngày khi khác
 * hôm nay. `withDate`: luôn kèm ngày (hạn đang được đổi sang ngày khác).
 */
export function useMoment({ withDate = false }: { withDate?: boolean } = {}): (iso: string) => string {
  const t = useT()
  const format = useFormat()
  return (iso) => (!withDate && format.date(iso) === format.date(new Date())
    ? format.time(iso)
    : t('monitoring.moment', { time: format.time(iso), date: format.dayMonth(iso) }))
}
