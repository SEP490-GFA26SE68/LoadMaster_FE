/**
 * Lời gọi API của thẻ Lumo. Hàm → endpoint backend:
 *   optimizeTripRoute → POST /api/trips/{id}/optimize-route, GET /api/trips/route-optimization-jobs/{jobUuid}
 *   approveRoutePlan → POST /api/route-plans/{id}/approve
 *   approveLoadPlan → POST /api/load-plans/{id}/approve
 * Việc còn lại của thẻ (duyệt tài xế) dùng hàm sẵn có của màn tương ứng (`approveTripClaim`; xem `card-executors.ts`).
 *
 * Thẻ chỉ cần biết lời gọi **thành công hay không**: không hàm nào ở đây đọc thân trả về (không đổi kiểu, không ném khi thân sai dạng), để một thân lạ sau khi máy chủ đã làm xong không bị báo là lỗi.
 * `api().post` đã mở phong bì và chịu thân hỏng (thành `null`), nên đây là hết việc.
 */
import { runRouteOptimization } from '@/features/trips/route-optimize-job'
import { api } from '@/lib/api-client'

/** Giới hạn chờ của tối ưu tuyến: máy chủ gọi dịch vụ bản đồ lần lượt nhiều lần nên lâu hơn mặc định 15 giây của client. Quá giờ thì thẻ nói "chưa biết" (việc có thể vẫn đang chạy). */
export const ROUTE_OPTIMIZE_TIMEOUT_MS = 60_000

/**
 * Tối ưu tuyến của chuyến: máy chủ lập các phương án tuyến A · B · C. Máy chủ mới nhận việc rồi chạy nền (202 kèm mã job): thẻ chờ job xong tới
 * `ROUTE_OPTIMIZE_TIMEOUT_MS` qua `runRouteOptimization` (dùng chung với nút "Tối ưu tuyến" của màn chuyến); quá giờ là `TIMEOUT` để thẻ nói "chưa biết".
 * Máy chủ cũ tính xong mới trả lời: lời gửi cũng chờ tới chừng đó, thân trả về không được đọc.
 */
// POST /api/trips/{id}/optimize-route · GET /api/trips/route-optimization-jobs/{jobUuid}
export async function optimizeTripRoute(tripId: string): Promise<void> {
  await runRouteOptimization(tripId, { postTimeoutMs: ROUTE_OPTIMIZE_TIMEOUT_MS, waitMs: ROUTE_OPTIMIZE_TIMEOUT_MS, timeoutCode: 'TIMEOUT' })
}

/**
 * Duyệt một phương án tuyến A · B · C của lần tối ưu tuyến mới nhất: máy chủ áp thứ tự điểm giao của phương án, chuyến Nháp thành Đã lập kế hoạch và các phương án xếp
 * hàng của chuyến thành lỗi thời. Từ chối bằng `ROUTE_PLAN_NOT_FOUND`, `ROUTE_PLAN_ALREADY_APPROVED`, `TRIP_NOT_EDITABLE`.
 */
// POST /api/route-plans/{id}/approve
export async function approveRoutePlan(routePlanId: string): Promise<void> {
  await api().post<unknown>(`/api/route-plans/${encodeURIComponent(routePlanId)}/approve`)
}

/**
 * Duyệt phương án xếp hàng. Planner dùng `approveBackendLoadPlan` và đọc cả phương án trả về (nhiều kiện, nhiều vùng) bằng `loadPlanOf`; thẻ không cần thân đó nên không đọc — thân sai dạng sau
 * một lần duyệt đã thành công không thành "lỗi". Từ chối bằng `PLAN_ALREADY_APPROVED`, `PLAN_STALE`, `PLAN_TRIP_NOT_PLANNED`.
 */
// POST /api/load-plans/{id}/approve
export async function approveLoadPlan(loadPlanId: string): Promise<void> {
  await api().post<unknown>(`/api/load-plans/${encodeURIComponent(loadPlanId)}/approve`)
}
