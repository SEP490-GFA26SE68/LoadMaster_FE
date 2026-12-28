import { useT } from '@/lib/i18n'

/** Dòng dưới tiêu đề Đội xe: tổng số xe khớp bộ lọc mà máy chủ trả (`totalElements`), không phải số dòng của trang đang xem. */
export function FleetHeroSummary({ count }: { count: number }) {
  const t = useT()
  return <span>{t('fleet.hero.count', { count })}</span>
}
