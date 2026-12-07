/**
 * Tối ưu tuyến chạy nền trên máy chủ. Hàm → endpoint backend:
 *   runRouteOptimization → POST /api/trips/{id}/optimize-route, rồi GET /api/trips/route-optimization-jobs/{jobUuid}
 *
 * Máy chủ nhận việc (202, `jobUuid`, trạng thái `PENDING`) và chạy nền; dịch vụ bản đồ lỗi thì job ở `RETRY` và được thử lại
 * (tối đa 15 phút). Hàm đọc lại job tới khi xong: `COMPLETED` là ba phương án A · B · C đã lưu; `FAILED` ném mã của máy chủ
 * (`MISSING_STOP_COORDINATES`, `GOONG_UNAVAILABLE`…); `CANCELLED` là điểm giao đã đổi trong lúc chờ. Máy chủ cũ trả ba phương án
 * ngay (200, không `jobUuid`) thì xong luôn.
 */
import { ApiError, api } from '@/lib/api-client'

export const ROUTE_JOB_POLL_MS = 1_500
/** Nút "Tối ưu tuyến" chờ tối đa 2 phút; quá thì nói máy chủ vẫn đang làm (thường là đang thử lại vì dịch vụ bản đồ lỗi). */
export const ROUTE_JOB_WAIT_MS = 120_000

type JobDto = { jobUuid?: unknown; status?: unknown; failureCode?: unknown } | null

type RunOptions = {
  /** Giới hạn của lời gửi: máy chủ cũ tính xong mới trả lời nên lâu hơn mặc định 15 giây của client */
  postTimeoutMs?: number
  waitMs?: number
  pollMs?: number
  /** Mã ném khi hết thời gian chờ mà job chưa xong */
  timeoutCode?: string
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Mã lỗi đúng dạng của máy chủ; còn lại là mã chung, không bao giờ in chữ thô. */
function failureCodeOf(value: unknown): string {
  return typeof value === 'string' && /^[A-Z0-9_]{1,64}$/.test(value) ? value : 'ROUTE_OPTIMIZATION_FAILED'
}

// POST /api/trips/{id}/optimize-route · GET /api/trips/route-optimization-jobs/{jobUuid}
export async function runRouteOptimization(tripId: string, options: RunOptions = {}): Promise<void> {
  const {
    postTimeoutMs = 60_000,
    waitMs = ROUTE_JOB_WAIT_MS,
    pollMs = ROUTE_JOB_POLL_MS,
    timeoutCode = 'ROUTE_OPTIMIZATION_STILL_RUNNING',
    sleep = defaultSleep,
    now = Date.now,
  } = options
  const submitted = await api().post<JobDto>(`/api/trips/${encodeURIComponent(tripId)}/optimize-route`, { timeoutMs: postTimeoutMs })
  if (typeof submitted?.jobUuid !== 'string' || submitted.jobUuid === '') return
  const jobPath = `/api/trips/route-optimization-jobs/${encodeURIComponent(submitted.jobUuid)}`
  const deadline = now() + waitMs
  let job: JobDto = submitted
  for (;;) {
    const status = job?.status
    if (status === 'COMPLETED') return
    // Mã HTTP 422: lời từ chối dứt khoát, không phải lỗi tạm thời của mạng
    if (status === 'FAILED') throw new ApiError(failureCodeOf(job?.failureCode), { status: 422 })
    if (status === 'CANCELLED') throw new ApiError('ROUTE_OPTIMIZATION_CANCELLED', { status: 409 })
    if (now() >= deadline) throw new ApiError(timeoutCode)
    await sleep(pollMs)
    job = await api().get<JobDto>(jobPath)
  }
}
