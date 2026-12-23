import { isTransientApiError } from '@/lib/api-client'
import { consecutiveFailures, MAX_POLL_FAILURES, pollInterval, type PolledQuery } from '@/lib/polling'
import { isOptimizationTerminal } from './initial-optimization-action'

/**
 * Nhịp hỏi trạng thái của một lần chạy tối ưu. Những giây đầu là lúc số đổi nhanh nhất nên hỏi mỗi giây, sau đó hai giây một lần. Mất
 * mạng thì nhịp giãn dần rồi dừng (`pollInterval`); máy chủ từ chối hẳn thì dừng ngay — hỏi thêm cũng chỉ nhận cùng câu trả lời.
 */
export const FAST_POLL_MS = 1_000
export const SLOW_POLL_MS = 2_000
export const FAST_READS = 15

type JobQuery = PolledQuery & {
  readonly state: { readonly data?: { readonly status: string } | undefined; readonly error: unknown; readonly dataUpdateCount: number }
}

/** Đọc thêm cũng vô ích: lần chạy đã kết thúc, hoặc máy chủ từ chối hẳn. */
function settled({ state }: JobQuery): boolean {
  return isOptimizationTerminal(state.data?.status) || (state.error !== null && !isTransientApiError(state.error))
}

export function jobPollInterval(query: JobQuery): number | false {
  return settled(query) ? false : pollInterval(query, query.state.dataUpdateCount < FAST_READS ? FAST_POLL_MS : SLOW_POLL_MS)
}

/** Tab ẩn thì không hỏi; hiện lại là hỏi ngay, kể cả khi đã dừng vì mất mạng. */
export function refetchJobOnFocus(query: JobQuery): false | 'always' {
  return settled(query) ? false : 'always'
}

/** `retrying`: đang mất kết nối và còn tự hỏi lại; `stopped`: đã thôi tự hỏi, chờ người dùng bấm; `null`: vẫn đọc được. */
export type RunConnection = 'retrying' | 'stopped' | null

export function runConnection(query: JobQuery | undefined): RunConnection {
  if (query === undefined || settled(query)) return null
  const failures = consecutiveFailures(query)
  if (failures === 0) return null
  return failures >= MAX_POLL_FAILURES ? 'stopped' : 'retrying'
}
