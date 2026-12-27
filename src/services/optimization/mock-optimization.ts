import type { OptimizationRequest, OptimizationResult } from '@/domain/models'
import { completedResult, failedResult, mockJobId, packInput, planMockRun } from './mock-plan'
import type { OptimizationProgress } from './OptimizationService'
import { packWholeLane } from './shelf-packer'

export type MockRunOptions = {
  /** Đồng hồ ms cho `runtimeMs`; test truyền đồng hồ giả để kết quả tất định. */
  readonly clock?: () => number
  readonly onProgress?: (progress: OptimizationProgress) => void
}

/**
 * Mock optimization thuần (Spec mục 11, LM-024) — chạy được trong worker và trong test, cùng request + seed cho cùng kết quả.
 * Kiểm request (`preflight`), xếp một dải liền từ vách trong ra cửa (`packWholeLane`), rồi dùng domain cho phần còn lại
 * (`completedResult`). Luôn `isMockResult: true`, `method: 'MOCK'`. Đây là **một** kết quả theo contract `optimize(request)` của Spec;
 * lần chạy của app ra các phương án ứng viên qua `runMockCandidates`.
 *
 * Khi `enforceLifo`, kiện xếp theo thứ tự điểm giao, điểm cuối trước; không bật thì theo thứ tự chọn.
 */
export function runMockOptimization(request: OptimizationRequest, { clock = () => performance.now(), onProgress }: MockRunOptions = {}): OptimizationResult {
  const startedAt = clock()
  const jobId = mockJobId(request)
  const planned = planMockRun(request)
  if (!planned.ok) return failedResult(request, planned.instances, jobId, clock() - startedAt)
  const { plan } = planned
  const packed = packWholeLane({ ...packInput(plan, request.settings.enforceLifo ? plan.lifo : plan.chosen), onProgress })
  return completedResult(plan, packed, jobId, () => clock() - startedAt)
}
