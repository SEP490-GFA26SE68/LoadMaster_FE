import { z } from 'zod'
import { isApiError } from '@/lib/api-client'
import { backendConfig } from '@/lib/backend-config'

export type OptimizationActionScope = { userId: string; companyId: string; tripId: string }

const actionSchema = z.object({
  key: z.uuid(),
  request: z.object({ tripId: z.string().regex(/^[1-9]\d*$/), keepPinsFromPlanId: z.string().regex(/^[1-9]\d*$/).optional() }).strict(),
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
