import { PLAN_LABELS, type OptimizationRequest, type OptimizationResult, type PlanObjective } from '@/domain/models'
import { chooseLayouts } from './candidate-layouts'
import { completedResult, failedResult, mockJobId, planMockRun } from './mock-plan'
import type { OptimizationProgress } from './OptimizationService'

/** Tiến trình của một phương án ứng viên: số instance đã xét trong lượt xếp của mục tiêu đó. */
export type CandidateProgress = OptimizationProgress & { readonly objective: PlanObjective }

export type CandidatePlan = { readonly objective: PlanObjective; readonly result: OptimizationResult }

/**
 * Một job ra một tới ba phương án, theo thứ tự `PLAN_OBJECTIVES`. Nhãn A · B · C là thứ tự của phương án trong lần chạy; `jobId` của
 * từng kết quả là mã job kèm nhãn (`…-A`).
 */
export type CandidateRun = { readonly jobId: string; readonly plans: readonly CandidatePlan[] }

export type CandidateRunOptions = {
  /** Đồng hồ ms cho `runtimeMs`; test truyền đồng hồ giả để kết quả tất định. */
  readonly clock?: () => number
  readonly onProgress?: (progress: CandidateProgress) => void
}

/**
 * Các phương án ứng viên của một lần chạy, thuần và tất định như `runMockOptimization`: cùng request + seed cho cùng kết quả. Mock dựng
 * vài cách xếp trên cùng request rồi mỗi mục tiêu lấy cách tốt nhất theo chỉ số của chính nó (`chooseLayouts`): gọn nhất, gom theo điểm
 * giao, vững nhất. Hai mục tiêu chọn trùng một cách xếp thì chỉ có một phương án — mock không sửa số cho khác đi. Không cách nào đủ
 * kiện thì chỉ có một phương án, còn kiện chưa xếp.
 *
 * `runtimeMs` của từng phương án là thời gian kiểm request, dựng các cách xếp và phần domain tính cho nó. Request không chạy được thì
 * lần chạy có một kết quả `FAILED`. Tiến trình báo theo lượt xếp của từng mục tiêu, lần lượt theo `PLAN_OBJECTIVES`.
 */
export function runMockCandidates(request: OptimizationRequest, { clock = () => performance.now(), onProgress }: CandidateRunOptions = {}): CandidateRun {
  const startedAt = clock()
  const jobId = mockJobId(request)
  const planned = planMockRun(request)
  if (!planned.ok) {
    return { jobId, plans: [{ objective: 'GON_NHAT', result: failedResult(request, planned.instances, `${jobId}-${PLAN_LABELS[0]}`, clock() - startedAt) }] }
  }
  const { plan } = planned
  const prepareMs = clock() - startedAt
  const { chosen, packMs } = chooseLayouts(plan, {
    clock,
    report: (objective) => onProgress && ((progress) => onProgress({ objective, ...progress })),
  })
  const plans = chosen.map(({ objective, packed }, index): CandidatePlan => {
    const finishFrom = clock()
    return { objective, result: completedResult(plan, packed, `${jobId}-${PLAN_LABELS[index]}`, () => prepareMs + packMs + (clock() - finishFrom)) }
  })
  return { jobId, plans }
}
