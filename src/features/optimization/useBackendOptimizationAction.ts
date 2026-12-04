import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { fetchBackendLoadPlans, fetchBackendOptimizationJob } from './backend-optimization-api'
import { canFetchOptimizationPlans } from './backend-job-status'
import { isOptimizationTerminal, type OptimizationActionScope } from './initial-optimization-action'
import { optimizationJobOf } from './load-plan-dto'
import { uniqueSolverConstraints } from './solver-constraints'
import { useInitialOptimizationAction } from './useInitialOptimizationAction'

/**
 * Hành động tối ưu của chuyến (khoá một lần trong `sessionStorage`) kèm việc đọc job của nó tới khi kết thúc và các phương án đã lưu. Dùng
 * chung cho nút "Chạy tối ưu" của Thiết lập tối ưu và "Chạy lại tối ưu" của màn So sánh: cùng phạm vi người / công ty / chuyến, nên hai màn
 * thấy cùng một hành động — đang có lần chạy chưa xong thì không màn nào tạo thêm. `blocked`: lý do của màn không cho bấm (nút tắt).
 */
export function useBackendOptimizationAction(scope: OptimizationActionScope, blocked: boolean) {
  const initial = useInitialOptimizationAction(scope)
  const jobId = initial.action?.jobId ?? null
  const key = ['backend', scope.userId, scope.companyId] as const
  const job = useQuery({
    queryKey: [...key, 'optimization-job', jobId],
    enabled: jobId !== null,
    retry: false,
    queryFn: async () => {
      const dto = await fetchBackendOptimizationJob(jobId!)
      if (!dto || typeof dto.status !== 'string') throw new Error('OPTIMIZATION_RESPONSE_UNKNOWN')
      const receivedId = dto.jobId ?? dto.job_uuid ?? dto.job_id
      if (receivedId !== undefined && receivedId !== jobId) throw new Error('OPTIMIZATION_RESPONSE_UNKNOWN')
      return { ...optimizationJobOf({ ...dto, jobId: receivedId ?? jobId!, status: dto.status }), creditStatus: dto.creditStatus, failureCode: dto.failureCode }
    },
    refetchInterval: query => query.state.status === 'error' || isOptimizationTerminal(query.state.data?.status) ? false : 2000,
    refetchIntervalInBackground: false,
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
  return { initial, jobId, job, plans, terminal, resolved, mayStart, constraintCodes }
}
