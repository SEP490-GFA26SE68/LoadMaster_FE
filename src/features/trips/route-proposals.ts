import { sameStops } from './stop-order-draft'
import type { BackendRoutePlanSummary, TripStopApiResponse } from './trips-backend-api'

/** Một đề xuất tuyến A · B · C của một lần tối ưu: luôn có nhãn. */
export type RouteProposal = BackendRoutePlanSummary & { readonly candidateLabel: string }

/** Thứ tự điểm giao của một đề xuất, mã điểm dạng chuỗi như cả màn. */
export function proposedOrder(plan: Pick<BackendRoutePlanSummary, 'orderedStops'>): string[] {
  return (plan.orderedStops ?? []).map(String)
}

/**
 * Các đề xuất trong mọi tuyến đã lưu của chuyến. Bản không nhãn là tuyến máy chủ tính cho thứ tự điều phối viên tự chốt, hay bản đổi đường
 * khi xe đang chạy: không phải đề xuất. Tuyến hết hiệu lực (thêm, bớt điểm, đổi giờ hay kho xuất phát) thì đề xuất từng duyệt còn giữ dấu cũ —
 * chuyến không còn tuyến nào đang dùng thì không đề xuất nào là "Đã duyệt", và duyệt lại được.
 */
export function proposalsOf(plans: readonly BackendRoutePlanSummary[]): RouteProposal[] {
  const routed = plans.some((plan) => plan.isActive)
  return plans.flatMap(({ candidateLabel, ...plan }) => (
    candidateLabel === null ? [] : [{ ...plan, candidateLabel, approved: plan.approved && routed }]
  ))
}

/**
 * Lần tối ưu tính theo danh sách điểm giao cũ: chuyến đã thêm hay bớt điểm sau đó nên máy chủ từ chối duyệt mọi đề xuất của nó
 * (400 `STOP_ORDER_INVALID`). Chưa đọc được điểm của chuyến thì chưa kết luận gì.
 */
export function isOutdatedRun(
  plans: readonly Pick<BackendRoutePlanSummary, 'orderedStops'>[],
  stops: readonly Pick<TripStopApiResponse, 'id'>[] | undefined,
): boolean {
  if (!stops) return false
  const current = stops.map(({ id }) => String(id))
  return plans.some((plan) => {
    const order = proposedOrder(plan)
    return order.length > 0 && !sameStops(order, current)
  })
}
