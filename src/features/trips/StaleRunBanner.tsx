import { Link } from 'react-router'
import { Banner } from '@/components/Banner'
import { useAuthSafe } from '@/features/auth/AuthProvider'
import { can } from '@/features/auth/permissions'
import { useT } from '@/lib/i18n'
import { useBackendTripIdQuery } from './useBackendTripQuery'
import { useBackendTripDetailQuery } from './useTripsQuery'

/**
 * Câu "phương án đã lỗi thời" của So sánh bản máy chủ, một lần cho cả lần chạy. Lối tới Thiết lập tối ưu chỉ có khi người xem chạy được tối
 * ưu và chuyến còn Đã lập kế hoạch — ở pha khác màn đó không làm được gì.
 */
export function StaleRunBanner({ tripParam }: { tripParam: string }) {
  const t = useT()
  const user = useAuthSafe()?.user ?? null
  const allowed = user !== null && can(user.role, 'optimization.run')
  const tripId = useBackendTripIdQuery(tripParam, allowed)
  const detail = useBackendTripDetailQuery(allowed ? (tripId.data ?? '') : '')
  const canRun = allowed && detail.data?.trip.status === 'PLANNED'
  return (
    <Banner tone="warning" action={canRun ? (
      <Link to={`/chuyen/${encodeURIComponent(tripParam)}/toi-uu`}
        className="rounded-sm font-medium text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        {t('vehicleSuggest.offer.openSetup')}
      </Link>
    ) : undefined}>
      {t('serverPlans.planner.staleReason')}
    </Banner>
  )
}
