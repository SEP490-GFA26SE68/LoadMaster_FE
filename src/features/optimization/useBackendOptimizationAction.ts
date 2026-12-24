import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { fetchBackendLoadPlans, fetchBackendOptimizationJob, type BackendLoadPlan } from './backend-optimization-api'
import { canFetchOptimizationPlans, runRefund, type RunRefund } from './backend-job-status'
import { isOptimizationTerminal, type OptimizationActionScope } from './initial-optimization-action'
import { optimizationJobOf, type OptimizationJob } from './load-plan-dto'
import { jobPollInterval, refetchJobOnFocus, runConnection, type RunConnection } from './run-poll'
import { uniqueSolverConstraints } from './solver-constraints'
import { useInitialOptimizationAction } from './useInitialOptimizationAction'

/** Lần chạy của hành động hiện tại, đủ cho màn dựng hộp chạy, dải "Đang chạy" và biết lúc nào sang So sánh. */
export type RunSnapshot = {
  readonly jobId: string
  /** `null` cho tới lần đọc trạng thái đầu tiên. */
  readonly job: OptimizationJob | null
  /** `null` khi chưa đọc phương án (lần chạy chưa xong, hoặc kết thúc mà không lưu phương án nào). */
  readonly plans: readonly BackendLoadPlan[] | null
  /** Lỗi hẳn. Mất kết nối tạm thời không phải lỗi của lần chạy: xem `connection`. */
  readonly error: unknown
  readonly connection: RunConnection
  readonly constraintCodes: readonly string[]
  /** Credit của lần chạy đã được hoàn hay đang được hoàn, theo máy chủ. */
  readonly refund: RunRefund
  /** Đã xong nhưng phương án còn đang đọc: hộp chạy giữ nguyên bố cục đang chạy cho tới khi biết kết quả. */
  readonly settling: boolean
  /** Lần chạy có sẵn từ trước khi màn này mở. */
  readonly restored: boolean
  /** Đọc lại trạng thái ngay (nút "Kiểm tra lại trạng thái"). */
  readonly recheck: () => void
}

/**
 * Hành động tối ưu của chuyến (khoá một lần trong `sessionStorage`) kèm việc đọc job của nó tới khi kết thúc và các phương án đã lưu. Dùng
 * chung cho nút "Chạy tối ưu" của Thiết lập tối ưu và "Chạy lại tối ưu" của màn So sánh: cùng phạm vi người / công ty / chuyến, nên hai màn
 * thấy cùng một hành động — đang có lần chạy chưa xong thì không màn nào tạo thêm. `blocked`: lý do của màn không cho bấm (nút tắt).
 */
export function useBackendOptimizationAction(scope: OptimizationActionScope, blocked: boolean) {
  const client = useQueryClient()
  const initial = useInitialOptimizationAction(scope)
  const jobId = initial.action?.jobId ?? null
  const key = ['backend', scope.userId, scope.companyId] as const
  const jobKey = [...key, 'optimization-job', jobId]
  const job = useQuery({
    queryKey: jobKey,
    enabled: jobId !== null,
    retry: false,
    queryFn: async () => {
      const dto = await fetchBackendOptimizationJob(jobId!)
      if (!dto || typeof dto.status !== 'string') throw new Error('OPTIMIZATION_RESPONSE_UNKNOWN')
      const receivedId = dto.jobId ?? dto.job_uuid ?? dto.job_id
      if (receivedId !== undefined && receivedId !== jobId) throw new Error('OPTIMIZATION_RESPONSE_UNKNOWN')
      return { ...optimizationJobOf({ ...dto, jobId: receivedId ?? jobId!, status: dto.status }), creditStatus: dto.creditStatus, failureCode: dto.failureCode }
    },
    refetchInterval: jobPollInterval,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: refetchJobOnFocus,
  })
  const plans = useQuery({
    queryKey: [...key, 'optimization-plans', jobId],
    enabled: jobId !== null && canFetchOptimizationPlans(job.data?.status),
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: () => fetchBackendLoadPlans(jobId!),
  })
  const terminal = job.data !== undefined && isOptimizationTerminal(job.data.status)
  // Job đã kết thúc: mã của nó là "lần chạy đã xong" mà `handleStartNew` đòi trước khi tạo hành động mới
  const resolved = terminal ? jobId : null
  const mayStart = !blocked && !initial.isPending && initial.notice !== 'storage'
    && (!initial.action || (jobId !== null && resolved === jobId))
  const constraintCodes = useMemo(() => uniqueSolverConstraints(plans.data ?? []), [plans.data])
  // Trình duyệt mất mạng thì Query tạm dừng lần đọc chứ không hỏng: không có lỗi nào để đếm. Còn lại, `errorUpdateCount` đổi ở mỗi lần
  // hỏng nên câu "đang thử lại" / "đã dừng" theo kịp số lần hỏng liên tiếp
  const connection: RunConnection = job.isPaused || plans.isPaused ? 'retrying'
    : job.errorUpdateCount === 0 ? null : runConnection(client.getQueryCache().find({ queryKey: jobKey, exact: true }))
  const { data: jobData, refetch } = job
  const planData = plans.data
  const error = (connection === null ? job.error : null) ?? plans.error
  const restored = jobId !== null && jobId === initial.restoredJobId
  const settling = terminal && plans.isPending && (plans.isFetching || plans.isPaused)
  const refund = runRefund(jobData?.creditStatus)
  const run = useMemo<RunSnapshot | null>(() => (jobId === null ? null : {
    jobId, job: jobData ?? null, plans: planData ?? null, error, connection, constraintCodes, refund, settling, restored, recheck: () => void refetch(),
  }), [jobId, jobData, planData, error, connection, constraintCodes, refund, settling, restored, refetch])
  return { initial, jobId, job, plans, terminal, resolved, mayStart, constraintCodes, run }
}
