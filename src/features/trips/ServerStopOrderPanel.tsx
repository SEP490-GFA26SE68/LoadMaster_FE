import { useT } from '@/lib/i18n'
import { NoRouteNotice } from './NoRouteNotice'
import { RoutePlanBar } from './RoutePlanBar'
import { StopOrderPanel } from './StopOrderPanel'
import type { StopItem } from './trip-summary'
import type { BackendActiveRoutePlan } from './trips-backend-api'
import type { ServerRouteOptimizer } from './useServerRouteOptimizer'
import type { StopOrder } from './useStopOrder'

/**
 * Khối thứ tự điểm giao trên dữ liệu máy chủ. "Tối ưu tuyến" ở đây chỉ sinh ba đề xuất A · B · C cho thẻ Phương án tuyến, chuyến chưa đổi
 * gì, nên không hỏi trước và không khoá nút chốt trong lúc chờ; duyệt một đề xuất mới đổi thứ tự (`ApproveRoutePlanButton`). Lỗi của việc
 * tối ưu nằm ở thông báo của `useServerRouteOptimizer`.
 */
export function ServerStopOrderPanel({ confirmed, routePlan, stops, depotMissing, late, order, optimizer, canEdit }: {
  confirmed: boolean
  /** Tuyến của thứ tự đang lưu; `null` khi chưa có, `undefined` khi đang đọc hoặc đọc lỗi. */
  routePlan: BackendActiveRoutePlan | null | undefined
  /** Các điểm theo thứ tự đang lưu. */
  stops: readonly StopItem[]
  /** Kho xuất phát chưa có toạ độ: máy chủ không tính được tuyến nào. */
  depotMissing: boolean
  /** Số điểm có giờ đến dự kiến sau hạn giao. */
  late: number
  order: StopOrder
  optimizer: ServerRouteOptimizer
  canEdit: boolean
}) {
  const t = useT()
  const missing = stops.filter(({ lat, lng }) => lat === undefined || lng === undefined).map(({ name }) => name)
  const { totalDistanceMeters: meters = null, totalDurationSeconds: seconds = null } = routePlan ?? {}
  return (
    <StopOrderPanel
      order={order}
      stops={stops}
      confirmed={confirmed}
      canEdit={canEdit}
      route={meters !== null && seconds !== null ? <RoutePlanBar totalKm={meters / 1000} totalMinutes={Math.round(seconds / 60)} late={late} /> : null}
      notice={confirmed && routePlan === null ? <NoRouteNotice warnings={order.warnings} missing={missing} depotMissing={depotMissing} canEdit={canEdit} /> : null}
      optimize={{
        label: t(optimizer.pending ? 'trips.optimization.waitingMaps' : 'trips.routePlan.optimize'),
        pending: optimizer.pending,
        error: null,
        onRun: optimizer.run,
      }}
    />
  )
}
