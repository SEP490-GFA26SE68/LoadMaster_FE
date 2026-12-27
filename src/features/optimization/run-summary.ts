import { runFailed } from './backend-job-status'
import type { OptimizationJob } from './load-plan-dto'

/** Phần của lần chạy mà dải tóm tắt cần (`RunSnapshot` và test đều khớp). */
type SummarizedRun = {
  readonly job: OptimizationJob | null
  readonly plans: readonly unknown[] | null
  readonly error: unknown
  readonly settling: boolean
}

/**
 * Điều dải một dòng của Thiết lập tối ưu (`RunBackgroundBar`) nói về lần chạy; `null` là dải không vẽ gì — chưa đọc được trạng thái, lỗi hẳn,
 * hay kết thúc mà không ra phương án — và thẻ hành động phía trên nói thay. Vừa xong mà phương án còn đang đọc (`settling`) thì theo trạng
 * thái máy chủ báo, để dải không tắt rồi hiện lại; riêng `SUCCESS` cũ chưa nói có phương án hay không nên chờ đọc xong.
 */
export function runSummary(run: SummarizedRun | null): 'running' | 'done' | 'partial' | null {
  if (run === null || run.job === null || run.error) return null
  const { status, finished } = run.job
  if (!finished) return 'running'
  if (runFailed(status)) return null
  const known = (run.plans?.length ?? 0) > 0 || (run.settling && status !== 'SUCCESS')
  if (!known) return null
  return status === 'PARTIAL' ? 'partial' : 'done'
}
