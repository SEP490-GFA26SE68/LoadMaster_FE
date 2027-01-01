import { expect, test } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { FAST_POLL_MS, FAST_READS, jobPollInterval, refetchJobOnFocus, runConnection, SLOW_POLL_MS } from './run-poll'

const offline = new ApiError('NETWORK_ERROR', { status: 0 })

/** Trạng thái Query sau `reads` lần đọc được và `failures` lần hỏng liên tiếp. */
function queryOf({ status = 'RUNNING', reads = 1, failures = 0, error = failures > 0 ? offline : null }: { status?: string; reads?: number; failures?: number; error?: unknown } = {}) {
  return {
    state: {
      data: reads === 0 ? undefined : { status },
      error,
      dataUpdateCount: reads,
      dataUpdatedAt: reads === 0 ? 0 : 1_000,
      errorUpdatedAt: failures === 0 ? 0 : 2_000,
      errorUpdateCount: failures,
    },
  }
}

test('hỏi mỗi giây trong mười lăm lần đọc đầu, sau đó hai giây một lần', () => {
  expect([FAST_POLL_MS, SLOW_POLL_MS, FAST_READS]).toEqual([1_000, 2_000, 15])
  expect(jobPollInterval(queryOf({ reads: 0 }))).toBe(1_000)
  expect(jobPollInterval(queryOf({ reads: 14 }))).toBe(1_000)
  expect(jobPollInterval(queryOf({ reads: 15 }))).toBe(2_000)
})

test('lần chạy đã kết thúc thì thôi hỏi, kể cả khi cửa sổ được mở lại', () => {
  for (const status of ['COMPLETED', 'PARTIAL', 'NO_SOLUTION', 'FAILED', 'TIMEOUT', 'CANCELLED']) {
    expect(jobPollInterval(queryOf({ status }))).toBe(false)
    expect(refetchJobOnFocus(queryOf({ status }))).toBe(false)
  }
  expect(refetchJobOnFocus(queryOf())).toBe('always')
})

test('mất mạng: nhịp giãn gấp đôi mỗi lần hỏng, tới lần thứ năm thì dừng', () => {
  expect([1, 2, 3, 4].map((failures) => jobPollInterval(queryOf({ failures })))).toEqual([2_000, 4_000, 8_000, 16_000])
  expect(jobPollInterval(queryOf({ failures: 5 }))).toBe(false)
  expect(refetchJobOnFocus(queryOf({ failures: 5 }))).toBe('always')
})

test('máy chủ từ chối hẳn (403, 404) hay trả lời không đọc được thì dừng ngay', () => {
  for (const error of [new ApiError('FORBIDDEN', { status: 403 }), new ApiError('NOT_FOUND', { status: 404 }), new Error('OPTIMIZATION_RESPONSE_UNKNOWN')]) {
    const query = queryOf({ failures: 1, error })
    expect(jobPollInterval(query)).toBe(false)
    expect(refetchJobOnFocus(query)).toBe(false)
    expect(runConnection(query)).toBeNull()
  }
})

test('tình trạng kết nối: đang đọc được, đang thử lại, đã dừng', () => {
  expect(runConnection(undefined)).toBeNull()
  expect(runConnection(queryOf())).toBeNull()
  expect(runConnection(queryOf({ failures: 1 }))).toBe('retrying')
  expect(runConnection(queryOf({ failures: 4 }))).toBe('retrying')
  expect(runConnection(queryOf({ failures: 5 }))).toBe('stopped')
})
