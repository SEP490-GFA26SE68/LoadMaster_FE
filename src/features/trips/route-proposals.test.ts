import { expect, test } from 'vitest'
import { isOutdatedRun, proposalsOf, proposedOrder } from './route-proposals'
import type { BackendRoutePlanSummary } from './trips-backend-api'

/** Các tuyến đã lưu của một chuyến như `GET /api/trips/{id}/route-plans` trả: đề xuất có nhãn, tuyến của thứ tự tự chốt thì không. */
function plan(id: number, extra: Partial<BackendRoutePlanSummary>): BackendRoutePlanSummary {
  return {
    id, tripId: 5, planVersion: id, totalDistanceMeters: 1000, totalDurationSeconds: 120, isActive: false, runId: 'run-1',
    candidateLabel: 'A', objective: 'SHORTEST', approved: false, orderedStops: [31, 12, 27], deadlineMissedCount: 0,
    createdAt: '2027-01-04T09:00:00', ...extra,
  }
}

test('chỉ giữ đề xuất có nhãn: tuyến của thứ tự tự chốt và bản đổi đường khi xe chạy không phải đề xuất', () => {
  const plans = [plan(900, { runId: null, candidateLabel: null, objective: null, isActive: true }), plan(70, {}), plan(71, { candidateLabel: 'B' })]
  expect(proposalsOf(plans).map(({ id }) => id)).toStrictEqual([70, 71])
})

test('đề xuất từng duyệt chỉ còn là "đã duyệt" khi chuyến còn một tuyến đang dùng', () => {
  const approved = plan(70, { approved: true })
  expect(proposalsOf([approved])[0]?.approved).toBe(false)
  expect(proposalsOf([{ ...approved, isActive: true }])[0]?.approved).toBe(true)
  // Đổi đường khi xe đang chạy: tuyến đang dùng là bản mới, đề xuất đã duyệt vẫn là đề xuất đã duyệt
  expect(proposalsOf([plan(900, { runId: null, candidateLabel: null, isActive: true }), approved])[0]?.approved).toBe(true)
})

test('lần tối ưu cũ khi tập điểm giao của chuyến đã khác; chỉ khác thứ tự thì vẫn duyệt được', () => {
  const stops = (...ids: number[]) => ids.map((id) => ({ id }))
  const run = [plan(70, {}), plan(71, { orderedStops: [12, 27, 31] })]
  expect(isOutdatedRun(run, stops(27, 31, 12))).toBe(false)
  expect(isOutdatedRun(run, stops(31, 12))).toBe(true)
  expect(isOutdatedRun(run, stops(31, 12, 27, 40))).toBe(true)
  expect(isOutdatedRun(run, stops(31, 12, 40))).toBe(true)
})

test('chưa đọc được điểm giao của chuyến, hay đề xuất không kèm thứ tự: chưa kết luận gì', () => {
  expect(isOutdatedRun([plan(70, {})], undefined)).toBe(false)
  expect(isOutdatedRun([plan(70, { orderedStops: null })], [{ id: 31 }])).toBe(false)
  expect(proposedOrder(plan(70, { orderedStops: null }))).toStrictEqual([])
  expect(proposedOrder(plan(70, {}))).toStrictEqual(['31', '12', '27'])
})
