import { expect, test } from 'vitest'
import { optimizationJobOf } from './load-plan-dto'
import { runSummary } from './run-summary'

/** Dải một dòng ở Thiết lập tối ưu nói gì về lần chạy — và khi nó nói thì thẻ hành động không nhắc lại. */
const run = (status: string | null, plans: number | null = null, error: unknown = null, settling = false) => ({
  job: status === null ? null : optimizationJobOf({ jobId: 'job-9', status }),
  plans: plans === null ? null : Array.from({ length: plans }, (_, index) => ({ id: index + 1 })),
  error,
  settling,
})

test('đang chờ hay đang chạy thì nói đang chạy', () => {
  expect(runSummary(run('PENDING'))).toBe('running')
  expect(runSummary(run('RUNNING'))).toBe('running')
})

test('đã xong và có phương án: xếp hết hay còn kiện chưa xếp', () => {
  expect(runSummary(run('COMPLETED', 3))).toBe('done')
  expect(runSummary(run('PARTIAL', 1))).toBe('partial')
})

test('vừa xong, phương án còn đang đọc: nói ngay theo trạng thái máy chủ, dải không tắt rồi hiện lại', () => {
  expect(runSummary(run('COMPLETED', null, null, true))).toBe('done')
  expect(runSummary(run('PARTIAL', null, null, true))).toBe('partial')
})

test('không có gì để nói: chưa đọc được trạng thái, lỗi hẳn, hay kết thúc mà không có phương án', () => {
  expect(runSummary(null)).toBeNull()
  expect(runSummary(run(null))).toBeNull()
  expect(runSummary(run('RUNNING', null, new Error('403')))).toBeNull()
  expect(runSummary(run('COMPLETED', null))).toBeNull()
  expect(runSummary(run('COMPLETED', 0))).toBeNull()
  expect(runSummary(run('FAILED'))).toBeNull()
})

test('không có lời giải: máy chủ có lưu một phương án rỗng, nhưng dải không gọi đó là đã xong', () => {
  expect(runSummary(run('NO_SOLUTION', null, null, true))).toBeNull()
  expect(runSummary(run('NO_SOLUTION', 1))).toBeNull()
})

test('`SUCCESS` cũ chưa nói có phương án hay không: chờ đọc xong phương án', () => {
  expect(runSummary(run('SUCCESS', null, null, true))).toBeNull()
  expect(runSummary(run('SUCCESS', 3))).toBe('done')
})
