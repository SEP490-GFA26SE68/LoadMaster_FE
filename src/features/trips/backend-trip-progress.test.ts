import { expect, test } from 'vitest'
import { backendTripProgress } from './backend-trip-progress'

/** Tiến trình của chuyến ở máy chủ: "Đã lập kế hoạch" nói đã chốt thứ tự điểm, không nói đã tối ưu hay đã duyệt phương án. */
const TRIP = { status: 'PLANNED', createdAt: '2026-11-06T08:15:00', cancelledFromStatus: null, cancelReason: null } as const
const plans = (approvedPlanId: string | null, ...list: { id: string; stale?: boolean }[]) => ({
  approvedPlanId, plans: list.map(({ id, stale = false }) => ({ id, stale })),
})
const read = (steps: ReturnType<typeof backendTripProgress>) =>
  steps.map((step) => [step.kind, step.state, step.stale ? 'stale' : step.note].filter(Boolean).join(' '))

test('Nháp: việc tiếp theo là chốt thứ tự, kể cả khi chưa đọc xong phương án', () => {
  const draft = { ...TRIP, status: 'DRAFT' } as const
  const steps = ['created done', 'ordered pending next', 'optimized pending', 'approved pending', 'loading pending', 'delivering pending', 'completed pending']
  expect(read(backendTripProgress(draft, undefined))).toEqual(steps)
  expect(read(backendTripProgress(draft, plans(null)))).toEqual(steps)
  // Đã duyệt rồi về Nháp (thêm, bớt điểm): vẫn phải chốt lại thứ tự trước, bản duyệt mang nhãn lỗi thời
  expect(read(backendTripProgress(draft, plans('1', { id: '1', stale: true }))).slice(1, 5))
    .toEqual(['ordered pending next', 'optimized done', 'approved done stale', 'loading pending'])
})

test('Đã lập kế hoạch, chưa có phương án: việc tiếp theo là tối ưu, chưa duyệt gì', () => {
  const steps = backendTripProgress(TRIP, plans(null))
  expect(read(steps)).toEqual(['created done', 'ordered done', 'optimized pending next', 'approved pending', 'loading pending', 'delivering pending', 'completed pending'])
  expect(steps[0]!.at).toBe('2026-11-06T01:15:00.000Z')
})

test('có phương án chưa duyệt: chờ duyệt; đã duyệt: chờ xếp; bản duyệt lỗi thời: chờ duyệt lại', () => {
  expect(read(backendTripProgress(TRIP, plans(null, { id: '1' })))[3]).toBe('approved pending next')
  expect(read(backendTripProgress(TRIP, plans('1', { id: '1' }))).slice(2, 5)).toEqual(['optimized done', 'approved done', 'loading pending next'])
  expect(read(backendTripProgress(TRIP, plans('1', { id: '1', stale: true }))).slice(2, 5)).toEqual(['optimized done', 'approved done stale', 'loading pending waitApproval'])
})

test('đã chốt thứ tự mà chưa đọc được phương án thì không nói việc tiếp theo', () => {
  expect(read(backendTripProgress(TRIP, undefined))).toEqual(['created done', 'ordered done', 'optimized pending', 'approved pending', 'loading pending', 'delivering pending', 'completed pending'])
})

test('từ lúc kho xếp trở đi: phương án đã duyệt là đương nhiên, mốc đang diễn ra theo trạng thái', () => {
  expect(read(backendTripProgress({ ...TRIP, status: 'LOADING' }, undefined))).toEqual(['created done', 'ordered done', 'optimized done', 'approved done', 'loading current', 'delivering pending', 'completed pending'])
  expect(read(backendTripProgress({ ...TRIP, status: 'IN_TRANSIT' }, undefined)).slice(4)).toEqual(['loading done', 'delivering current', 'completed pending'])
  expect(read(backendTripProgress({ ...TRIP, status: 'DELIVERED' }, undefined)).every((step) => step.endsWith('done'))).toBe(true)
})

test('chuyến huỷ: các mốc đã qua rồi tới mốc huỷ', () => {
  expect(read(backendTripProgress({ ...TRIP, status: 'CANCELLED', cancelledFromStatus: 'LOADING' }, undefined))).toEqual(['created done', 'ordered done', 'optimized done', 'approved done', 'loading done', 'cancelled done'])
  expect(read(backendTripProgress({ ...TRIP, status: 'CANCELLED', cancelledFromStatus: 'PLANNED' }, plans(null)))).toEqual(['created done', 'ordered done', 'cancelled done'])
  expect(read(backendTripProgress({ ...TRIP, status: 'CANCELLED', cancelledFromStatus: 'DRAFT' }, plans(null)))).toEqual(['created done', 'cancelled done'])
  expect(read(backendTripProgress({ ...TRIP, status: 'CANCELLED' }, plans(null)))).toEqual(['created done', 'cancelled done'])
})

test('mốc tối ưu mang giờ của lần chạy mới nhất; bản duyệt chỉnh tay không tính là một lần chạy', () => {
  const run = (id: string, createdAt: string | undefined, manuallyEdited = false) => ({ id, stale: false, manuallyEdited, ...(createdAt === undefined ? {} : { createdAt }) })
  const steps = backendTripProgress(TRIP, { approvedPlanId: '3', plans: [
    run('1', '2026-12-26T02:00:00.000Z'), run('2', '2026-12-27T08:12:00.000Z'), run('3', '2026-12-27T09:00:00.000Z', true),
  ] })
  expect(steps[2]!.at).toBe('2026-12-27T08:12:00.000Z')
  // Máy chủ cũ không trả ngày tạo: không có giờ, không đoán
  expect(backendTripProgress(TRIP, { approvedPlanId: null, plans: [run('1', undefined)] })[2]).not.toHaveProperty('at')
})

test('máy chủ nói kho đã xếp xong hay chưa: có mốc xếp xong; máy chủ cũ không nói thì không có mốc đó', () => {
  const loading = { ...TRIP, status: 'LOADING' } as const
  expect(read(backendTripProgress(loading, undefined, true)).slice(4, 6)).toEqual(['loading done', 'loaded current'])
  expect(read(backendTripProgress(loading, undefined, false)).slice(4, 6)).toEqual(['loading current', 'loaded pending'])
  expect(read(backendTripProgress({ ...TRIP, status: 'IN_TRANSIT' }, undefined, true)).slice(4, 7)).toEqual(['loading done', 'loaded done', 'delivering current'])
  expect(read(backendTripProgress(loading, undefined))).not.toContain('loaded pending')
})
