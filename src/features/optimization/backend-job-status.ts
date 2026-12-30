// SUCCESS is a legacy terminal state, not proof that every package was packed.
// Probe its saved plans; never rewrite it to COMPLETED or infer a plan from status alone.
export function canFetchOptimizationPlans(status?: string): boolean {
  // NO_SOLUTION vẫn lưu phương án rỗng kèm kiện chưa xếp — cần đọc để báo ràng buộc cụ thể.
  return ['COMPLETED', 'PARTIAL', 'SUCCESS', 'NO_SOLUTION'].includes(status?.toUpperCase() ?? '')
}

/**
 * Kết thúc mà không ra phương án dùng được. Hỏi trạng thái, đừng hỏi số phương án đã lưu: lần chạy `NO_SOLUTION` vẫn có một phương án rỗng.
 */
export function runFailed(status?: string): boolean {
  return ['NO_SOLUTION', 'FAILED', 'TIMEOUT', 'CANCELLED'].includes(status?.toUpperCase() ?? '')
}

/** Máy chủ nói gì về credit của lần chạy: đã hoàn, đang hoàn, hay không nói gì về việc hoàn (`null` — đã trừ, gói không giới hạn, máy chủ cũ). */
export type RunRefund = 'done' | 'pending' | null

export function runRefund(creditStatus?: string | null): RunRefund {
  return creditStatus === 'REFUNDED' ? 'done' : creditStatus === 'REFUND_PENDING' ? 'pending' : null
}

/** Vì sao lần chạy hỏng, theo mã của máy chủ. Mã lạ hay vắng là `null`: màn chỉ nói "Thất bại", không in mã thô. */
export function runFailureKey(failureCode?: string | null) {
  switch (failureCode) {
    case 'LEASE_EXPIRED':
    case 'JOB_INTERRUPTED': return 'serverRun.failures.interrupted' as const
    case 'DISPATCH_EXPIRED': return 'serverRun.failures.notPickedUp' as const
    case 'ENGINE_EXECUTION_FAILED': return 'serverRun.failures.engine' as const
    case 'PACKING_PROFILE_ORIENTATION_INVALID': return 'optimization.backend.action.rejected' as const
    default: return null
  }
}

/**
 * Máy chủ dừng lần chạy và hoàn credit vì đầu vào vừa đổi: thứ tự điểm giao (`failureCode` `STOP_ORDER_CHANGED`), hàng hoặc xe của chuyến
 * (`TRIP_INPUT_CHANGED`) — nói đúng lý do thay cho "Thất bại".
 */
export function getBackendJobStatusKey(status?: string, failureCode?: string | null) {
  switch (status?.toUpperCase()) {
    case 'PENDING': return 'optimization.backend.jobStatus.PENDING' as const
    case 'QUEUED': return 'optimization.backend.jobStatus.QUEUED' as const
    case 'RUNNING': return 'optimization.backend.jobStatus.RUNNING' as const
    case 'COMPLETED': return 'optimization.backend.jobStatus.COMPLETED' as const
    case 'SUCCESS': return 'optimization.backend.jobStatus.SUCCESS' as const
    case 'PARTIAL': return 'optimization.backend.jobStatus.PARTIAL' as const
    case 'NO_SOLUTION': return 'optimization.backend.jobStatus.NO_SOLUTION' as const
    case 'TIMEOUT': return 'optimization.backend.jobStatus.TIMEOUT' as const
    case 'FAILED':
      if (failureCode === 'STOP_ORDER_CHANGED') return 'optimization.backend.jobStatus.STOP_ORDER_CHANGED' as const
      if (failureCode === 'TRIP_INPUT_CHANGED') return 'optimization.backend.jobStatus.TRIP_INPUT_CHANGED' as const
      return 'optimization.backend.jobStatus.FAILED' as const
    case 'CANCELLED': return 'optimization.backend.jobStatus.CANCELLED' as const
    default: return 'optimization.backend.jobStatus.UNKNOWN' as const
  }
}
