/**
 * Lời gọi API của thẻ Lumo. Hàm → endpoint backend:
 *   optimizeTripRoute → POST /api/trips/{id}/optimize-route rồi poll GET /api/trips/route-optimization-jobs/{jobUuid}
 *   approveRoutePlan → POST /api/route-plans/{id}/approve
 *   approveLoadPlan → POST /api/load-plans/{id}/approve
 * Việc còn lại của thẻ (duyệt tài xế) dùng hàm sẵn có của màn tương ứng (`approveTripClaim`; xem `card-executors.ts`).
 *
 * Thẻ chỉ cần biết lời gọi **thành công hay không**: không hàm nào ở đây đọc thân A · B · C (không đổi kiểu, không ném khi thân sai dạng), để một thân lạ sau khi máy chủ đã làm xong không bị báo là lỗi.
 * `api().post` đã mở phong bì và chịu thân hỏng (thành `null`), nên đây là hết việc của POST; poll đọc `jobUuid` / `status`.
 */
import { api } from '@/lib/api-client'
import { waitForRouteOptimizationJob } from '@/features/trips/trips-backend-api'

/** Trần chờ poll job tối ưu tuyến (job còn sống trên máy chủ khi Goong lỗi). POST nhận 202 nhanh. */
export const ROUTE_OPTIMIZE_TIMEOUT_MS = 15 * 60 * 1000

/**
 * Tối ưu tuyến của chuyến: máy chủ nhận job rồi lập A · B · C khi Goong sống. Nút màn chuyến dùng `optimizeBackendTrip`;
 * thẻ dùng hàm này — POST 202 rồi poll tới `ROUTE_OPTIMIZE_TIMEOUT_MS`.
 */
// POST /api/trips/{id}/optimize-route
export async function optimizeTripRoute(tripId: string): Promise<void> {
  const submitted = await api().post<{ jobUuid?: string } | null>(`/api/trips/${encodeURIComponent(tripId)}/optimize-route`)
  const jobUuid = submitted?.jobUuid
  if (!jobUuid) return
  await waitForRouteOptimizationJob(jobUuid, { maxWaitMs: ROUTE_OPTIMIZE_TIMEOUT_MS })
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
