import { expect, test } from 'vitest'
import { backendTripProgress } from './backend-trip-progress'

/** Tiến trình của chuyến ở máy chủ: "Đã lập kế hoạch" chỉ nói đã chốt thứ tự điểm, không nói đã tối ưu hay đã duyệt phương án. */
const TRIP = { status: 'PLANNED', createdAt: '2026-11-06T08:15:00', cancelledFromStatus: null, cancelReason: null } as const
const plans = (approvedPlanId: string | null, ...list: { id: string; stale?: boolean }[]) => ({
  approvedPlanId, plans: list.map(({ id, stale = false }) => ({ id, stale })),
})
const read = (steps: ReturnType<typeof backendTripProgress>) =>
  steps.map((step) => [step.kind, step.state, step.stale ? 'stale' : step.note].filter(Boolean).join(' '))

test('Đã lập kế hoạch, chưa có phương án: việc tiếp theo là tối ưu, chưa duyệt gì', () => {
  const steps = backendTripProgress(TRIP, plans(null))
  expect(read(steps)).toEqual(['created done', 'optimized pending next', 'approved pending', 'loading pending', 'delivering pending', 'completed pending'])
  expect(steps[0]!.at).toBe('2026-11-06T01:15:00.000Z')
})

test('có phương án chưa duyệt: chờ duyệt; đã duyệt: chờ xếp; bản duyệt lỗi thời: chờ duyệt lại', () => {
  expect(read(backendTripProgress(TRIP, plans(null, { id: '1' })))[2]).toBe('approved pending next')
  expect(read(backendTripProgress(TRIP, plans('1', { id: '1' }))).slice(1, 4)).toEqual(['optimized done', 'approved done', 'loading pending next'])
  expect(read(backendTripProgress(TRIP, plans('1', { id: '1', stale: true }))).slice(1, 4)).toEqual(['optimized done', 'approved done stale', 'loading pending waitApproval'])
})

test('chưa đọc được phương án thì không nói việc tiếp theo', () => {
  expect(read(backendTripProgress(TRIP, undefined))).toEqual(['created done', 'optimized pending', 'approved pending', 'loading pending', 'delivering pending', 'completed pending'])
})

test('từ lúc kho xếp trở đi: phương án đã duyệt là đương nhiên, mốc đang diễn ra theo trạng thái', () => {
  expect(read(backendTripProgress({ ...TRIP, status: 'LOADING' }, undefined))).toEqual(['created done', 'optimized done', 'approved done', 'loading current', 'delivering pending', 'completed pending'])
  expect(read(backendTripProgress({ ...TRIP, status: 'IN_TRANSIT' }, undefined)).slice(3)).toEqual(['loading done', 'delivering current', 'completed pending'])
  expect(read(backendTripProgress({ ...TRIP, status: 'DELIVERED' }, undefined)).every((step) => step.endsWith('done'))).toBe(true)
})

test('chuyến huỷ: các mốc đã qua rồi tới mốc huỷ', () => {
  expect(read(backendTripProgress({ ...TRIP, status: 'CANCELLED', cancelledFromStatus: 'LOADING' }, undefined))).toEqual(['created done', 'optimized done', 'approved done', 'loading done', 'cancelled done'])
  expect(read(backendTripProgress({ ...TRIP, status: 'CANCELLED' }, plans(null)))).toEqual(['created done', 'cancelled done'])
})
