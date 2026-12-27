import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useT } from '@/lib/i18n'
import type { Trip, TripEta } from '@/lib/mock-db'
import { NoRouteNotice } from './NoRouteNotice'
import { RoutePlanBar } from './RoutePlanBar'
import { StopOrderPanel } from './StopOrderPanel'
import type { StopRow } from './trip-summary'
import { useOptimizeRouteMutation } from './useRouteQuery'
import type { StopOrder } from './useStopOrder'

/**
 * Khối thứ tự điểm giao trên kho mẫu. "Tối ưu tuyến" của kho mẫu áp thứ tự mới ngay (không có ba đề xuất để duyệt như máy chủ), nên hỏi
 * một lần trước khi chạy nếu chuyến đang có phương án xếp hàng dùng được, hoặc đang có thứ tự sắp dở chưa chốt.
 */
export function StoreStopOrderPanel({ trip, eta, stops, order, hasLivePlan, canEdit }: {
  trip: Trip
  /** `null` khi thứ tự đang lưu chưa có tuyến; `undefined` khi đang tải. */
  eta: TripEta | null | undefined
  /** Các điểm theo thứ tự đang lưu. */
  stops: readonly StopRow[]
  order: StopOrder
  hasLivePlan: boolean
  canEdit: boolean
}) {
  const t = useT()
  const optimize = useOptimizeRouteMutation(trip.id)
  const [asking, setAsking] = useState(false)
  const confirmed = trip.stopOrder !== undefined
  const missing = stops.filter((stop) => stop.lat === undefined || stop.lng === undefined).map((stop) => stop.name)

  function handleOptimize() {
    optimize.mutate(undefined, {
      onSuccess: (updated) => {
        order.reset()
        toast.success(t('trips.routePlan.done', { count: updated.stops.length }))
      },
      onSettled: () => setAsking(false),
    })
  }

  return (
    <>
      <StopOrderPanel
        order={order}
        stops={stops}
        confirmed={confirmed}
        canEdit={canEdit}
        route={eta ? (
          <RoutePlanBar
            totalKm={eta.totalKm}
            totalMinutes={eta.totalMinutes}
            rests={eta.restCount ? { count: eta.restCount, minutes: eta.restMinutes ?? 0 } : undefined}
            late={eta.missedStopIds.length}
            isMockResult={eta.isMockResult}
          />
        ) : null}
        routeNote={eta ? t('trips.routePlan.basis') : undefined}
        notice={confirmed && eta === null ? <NoRouteNotice warnings={order.warnings} missing={missing} canEdit={canEdit} /> : null}
        optimize={{
          label: t('trips.routePlan.optimize'),
          pending: optimize.isPending,
          error: optimize.error,
          onRun: () => (hasLivePlan || order.changed ? setAsking(true) : handleOptimize()),
        }}
      />
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t('stopOrder.dialog.optimizeTitle')}
        description={[hasLivePlan ? t('stopOrder.dialog.optimizeBody') : null, order.changed ? t('stopOrder.dialog.optimizeDraft') : null].filter(Boolean).join(' ')}
        cancelLabel={t('stopOrder.dialog.cancel')}
        confirmLabel={t('stopOrder.dialog.optimize')}
        pending={optimize.isPending}
        onConfirm={handleOptimize}
      />
    </>
  )
}
