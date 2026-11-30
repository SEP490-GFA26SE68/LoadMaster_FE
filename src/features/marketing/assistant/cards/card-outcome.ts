import { failureCodeOf } from '../assistant-proposal'
import type { CardOutcome } from './card-types'

/** Kết cục thành công của một thẻ một việc: `DONE`, `okCount` 1. */
export const DONE_OUTCOME: CardOutcome = Object.freeze({ status: 'DONE', okCount: 1, failures: Object.freeze([]) })

/**
 * Lời gọi lỗi: `FAILED`, một dòng lỗi ở vị trí 0 kèm mã của `ApiError` (`failureCodeOf`: mã đúng dạng, còn lại `OTHER`). Mất mạng (`NETWORK_ERROR`) hay hết giờ chờ (`TIMEOUT`) là kết quả
 * **chưa biết** — lời gọi có thể đã tới máy chủ; màn nói thẳng điều đó (`AssistantActionCard`).
 */
export function failedOutcome(error: unknown): CardOutcome {
  return { status: 'FAILED', okCount: 0, failures: [{ itemIndex: 0, code: failureCodeOf(error) }], error }
}
