/**
 * Lời gọi API mà thẻ của Lumo cần và app chưa có ở chỗ khác. Hàm → endpoint backend:
 *   approveRoutePlan → POST /api/route-plans/{id}/approve
 * Các việc còn lại của thẻ dùng hàm sẵn có của màn tương ứng (`optimizeBackendTrip`, `approveBackendLoadPlan`, `approveTripClaim`; xem `card-executors.ts`).
 */
import { api } from '@/lib/api-client'

/**
 * Duyệt một phương án tuyến A · B · C của lần tối ưu tuyến mới nhất: máy chủ áp thứ tự điểm giao của phương án, chuyến Nháp thành Đã lập kế hoạch và các phương án xếp
 * hàng của chuyến thành lỗi thời. Từ chối bằng `ROUTE_PLAN_NOT_FOUND`, `ROUTE_PLAN_ALREADY_APPROVED`, `TRIP_NOT_EDITABLE`.
 */
// POST /api/route-plans/{id}/approve
export async function approveRoutePlan(routePlanId: string): Promise<void> {
  await api().post<unknown>(`/api/route-plans/${encodeURIComponent(routePlanId)}/approve`)
}
