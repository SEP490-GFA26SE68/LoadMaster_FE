import { z } from 'zod'
import { isApiError } from '@/lib/api-client'
import { backendConfig } from '@/lib/backend-config'
import { isOrientationRejection } from './orientation-rejection'
import { isCapacityRejection } from './capacity-check'

export type OptimizationActionScope = { userId: string; companyId: string; tripId: string }

const actionSchema = z.object({
  key: z.uuid(),
  // `rerun`: chạy lại tối ưu với hạt giống mới (màn So sánh) — không đi cùng `keepPinsFromPlanId`.
  request: z.object({
    tripId: z.string().regex(/^[1-9]\d*$/),
    keepPinsFromPlanId: z.string().regex(/^[1-9]\d*$/).optional(),
    rerun: z.literal(true).optional(),
  }).strict().refine((request) => !(request.rerun && request.keepPinsFromPlanId)),
  jobId: z.string().min(1).optional(),
  dispatchStatus: z.enum(['ACCEPTED', 'UNKNOWN', 'ALREADY_ACCEPTED']).optional(),
}).strict()

export type InitialOptimizationAction = z.infer<typeof actionSchema>

export function optimizationActionStorageKey(scope: OptimizationActionScope): string {
  return `loadmaster.initial-optimization.v1:${JSON.stringify([
    backendConfig.apiUrl, scope.userId, scope.companyId, scope.tripId,
  ])}`
}

export function restoreOptimizationAction(scope: OptimizationActionScope): InitialOptimizationAction | null {
  const raw = sessionStorage.getItem(optimizationActionStorageKey(scope))
  if (raw === null) return null
  const action = actionSchema.parse(JSON.parse(raw))
  if (action.request.tripId !== scope.tripId) throw new Error('OPTIMIZATION_ACTION_SCOPE_MISMATCH')
  return action
}

export function saveOptimizationAction(scope: OptimizationActionScope, action: InitialOptimizationAction): void {
  // Whitelist only action metadata. No token, user profile, cargo or credit data is stored.
  sessionStorage.setItem(optimizationActionStorageKey(scope), JSON.stringify(actionSchema.parse(action)))
}

/**
 * Bỏ hành động của chuyến khỏi `sessionStorage` khi máy chủ đã từ chối dứt khoát lần tạo mà không giữ gì (hết credit): chỉ khi hành động còn mang đúng `key` này và chưa có mã job — màn khác hay thẻ khác đã thay
 * nó bằng khoá của mình thì để nguyên. Không bao giờ ném (đọc hỏng hay trình duyệt chặn thì để nguyên).
 */
export function clearOptimizationAction(scope: OptimizationActionScope, key: string): void {
  try {
    const action = restoreOptimizationAction(scope)
    if (action !== null && action.key === key && action.jobId === undefined) sessionStorage.removeItem(optimizationActionStorageKey(scope))
  } catch {
    // để nguyên
  }
}

/** Từ chối 409 mà máy chủ chưa tạo job, chưa trừ credit. */
const NOTHING_CREATED: readonly string[] = ['PLAN_TRIP_NOT_PLANNED', 'OPTIMIZATION_RERUN_NOT_AVAILABLE']

/**
 * Máy chủ từ chối dứt khoát lần tạo và không giữ gì cho khoá này — hết credit (402: việc nhận lần chạy hoàn tác, không có job), có kiện
 * mang Hướng đặt sai (400 `PACKAGE_ORIENTATION_INVALID`: kiểm trước khi giữ job hay trừ credit), hàng bắt buộc xếp vượt sức chở
 * của xe (400 `MUST_LOAD_EXCEEDS_VEHICLE`, cũng không job, không credit), chuyến chưa ở Đã lập kế hoạch (409 `PLAN_TRIP_NOT_PLANNED`: máy chủ
 * tra khoá cũ trước, rồi kiểm trạng thái trước khi tạo job hay trừ credit) hay chạy lại không còn được (409 `OPTIMIZATION_RERUN_NOT_AVAILABLE`). Gửi lại đúng khoá đó chỉ nhận lại cùng lời từ chối, nên nơi gọi bỏ hành động
 * (`clearOptimizationAction`) và nói lý do. Mất mạng, hết giờ, 5xx hay 409 khác thì không phải: kết quả chưa biết, giữ khoá.
 */
export function isDefinitiveRejection(error: unknown): boolean {
  return isOrientationRejection(error) || isCapacityRejection(error) || (isApiError(error) && (error.status === 402 || NOTHING_CREATED.includes(error.code)))
}

const JOB_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Máy chủ từ chối lần chạy vì hồ sơ đóng gói sai hướng (`PACKING_PROFILE_ORIENTATION_INVALID`, 400) nhưng đã giữ chỗ một job cho khoá này: mã job (UUID) khi đúng chuyến `tripId`, còn lại `null`.
 * Nơi gọi lưu mã đó vào hành động rồi chỉ GET job, không POST thay thế. Dùng chung cho màn Thiết lập tối ưu (`useInitialOptimizationAction`) và thẻ của Lumo.
 */
export function reservedJobId(error: unknown, tripId: string): string | null {
  if (!isApiError(error) || error.status !== 400 || error.code !== 'PACKING_PROFILE_ORIENTATION_INVALID') return null
  const id = error.params.job_id
  return typeof id === 'string' && JOB_UUID.test(id) && String(error.params.trip_id) === tripId ? id : null
}

export function isOptimizationTerminal(status?: string): boolean {
  return ['COMPLETED', 'SUCCESS', 'PARTIAL', 'NO_SOLUTION', 'FAILED', 'TIMEOUT', 'CANCELLED']
    .includes(status?.toUpperCase() ?? '')
}
