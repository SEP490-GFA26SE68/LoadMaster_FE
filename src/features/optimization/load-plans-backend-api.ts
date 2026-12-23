import { createBackendOptimizationJob, type BackendLoadPlan } from './backend-optimization-api'
/**
 * Tối ưu xếp hàng của chuyến khi nhóm `trips` nối backend. Hàm → endpoint:
 *   startLoadingOptimization → POST /api/trips/{tripId}/optimize-loading
 *   fetchOptimizationJob     → GET /api/trips/optimization-jobs/{jobId}
 *   fetchJobPlans            → GET /api/trips/optimization-jobs/{jobId}/plans
 *   fetchTripLoadPlans       → GET /api/trips/{tripId}/load-plans
 * `tripId` là mã số của máy chủ (màn đổi mã chuyến trên URL qua `resolveBackendTripId`).
 */

import { api } from '@/lib/api-client'
import {
  loadPlanOf,
  optimizationJobOf,
  sortCandidates,
  tripLoadPlansOf,
  type LoadPlan,
  type LoadPlanDto,
  type OptimizationJob,
  type OptimizationJobDto,
  type TripLoadPlans,
  type TripLoadPlansDto,
} from './load-plan-dto'

/** Kiểu của app dựng từ DTO — màn import từ đây, không từ `load-plan-dto.ts`. */
export type { JobProgress, JobStage, LoadPlacement, LoadPlan, OptimizationJob, SmallerVehicle } from './load-plan-dto'
export type { PlacementReason, PlacementWhy } from './placement-why-dto'
export type { PlanUnfit, UnfitReason } from '@/types/plan-unfit'

const tripPath = (tripId: string) => `/api/trips/${encodeURIComponent(tripId)}`
const jobPath = (jobId: string) => `/api/trips/optimization-jobs/${encodeURIComponent(jobId)}`

/**
 * Gửi một lần chạy (credit của một lần chạy, một tới ba phương án). Hết credit: 402 `INSUFFICIENT_CREDITS`, không tạo job nào. `keepPinsFromPlanId`: giữ nguyên
 * các kiện đã ghim của phương án đó (cùng chuyến) trong mọi phương án; bộ ghim không đứng vững là 400 `PINNED_SET_INVALID` trước khi chạy,
 * không trừ credit.
 */
// POST /api/trips/{tripId}/optimize-loading
export async function startLoadingOptimization(
  tripId: string, idempotencyKey: string, keepPinsFromPlanId?: string,
): Promise<{ readonly jobId: string; readonly pinnedCount: number }> {
  const started = await createBackendOptimizationJob(tripId, idempotencyKey, undefined, keepPinsFromPlanId)
  return { jobId: started.job_id!, pinnedCount: 0 }
}

// GET /api/trips/optimization-jobs/{jobId}
export async function fetchOptimizationJob(jobId: string): Promise<OptimizationJob> {
  return optimizationJobOf(await api().get<OptimizationJobDto>(jobPath(jobId)))
}

/** Phương án của một lần chạy, theo thứ tự A · B · C. */
// GET /api/trips/optimization-jobs/{jobId}/plans
export async function fetchJobPlans(jobId: string): Promise<LoadPlan[]> {
  return sortCandidates((await api().get<readonly LoadPlanDto[]>(`${jobPath(jobId)}/plans`)).map(loadPlanOf))
}

/**
 * Phương án mà hành động tối ưu đã đọc ở `GET …/optimization-jobs/{jobId}/plans` (thân thô của chính endpoint đó) đổi sang kiểu của app, để
 * cảnh kết của hộp chạy và màn So sánh dùng lại mà không đọc lần hai. Thân thiếu trường bắt buộc thì `null`.
 */
export function jobPlansOf(raw: readonly BackendLoadPlan[]): LoadPlan[] | null {
  try {
    return sortCandidates(raw.map((plan) => loadPlanOf(plan as unknown as LoadPlanDto)))
  } catch {
    return null
  }
}

// GET /api/trips/{tripId}/load-plans
export async function fetchTripLoadPlans(tripId: string): Promise<TripLoadPlans> {
  return tripLoadPlansOf(await api().get<TripLoadPlansDto>(`${tripPath(tripId)}/load-plans`))
}
