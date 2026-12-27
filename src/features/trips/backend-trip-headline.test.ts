import { describe, expect, test } from 'vitest'
import { backendTripHeadline } from './backend-trip-headline'

/**
 * Đầu màn Chi tiết chuyến của máy chủ: một dòng phụ cạnh chip trạng thái và đúng một việc chính, theo bước chuyến đang đứng. Việc của thẻ
 * khác (chốt thứ tự điểm giao) không lặp lại ở đầu màn.
 */
const plan = (id: string, more: Partial<{ stale: boolean; approved: boolean }> = {}) => ({ id, stale: false, approved: false, ...more })
const all = { assign: true, optimize: true, approve: true }
const none = { assign: false, optimize: false, approve: false }
const plans = (...list: ReturnType<typeof plan>[]) => ({ approvedPlanId: list.find((item) => item.approved)?.id ?? null, plans: list })

describe('chuyến còn lập kế hoạch', () => {
  test('chưa có điểm giao: thêm yêu cầu giao', () => {
    expect(backendTripHeadline({ status: 'DRAFT', stopCount: 0, plans: plans() }, all)).toEqual({ sub: null, primary: { kind: 'assign' }, secondary: null })
  })

  test('Nháp đã có điểm: việc kế là chốt thứ tự ở thẻ lộ trình, đầu màn không có nút chính', () => {
    expect(backendTripHeadline({ status: 'DRAFT', stopCount: 2, plans: plans() }, all)).toEqual({ sub: null, primary: null, secondary: null })
  })

  test('đã chốt, chưa có phương án: tối ưu xếp hàng', () => {
    expect(backendTripHeadline({ status: 'PLANNED', stopCount: 2, plans: plans() }, all).primary).toEqual({ kind: 'optimize' })
  })

  test('có phương án chờ duyệt: xem và duyệt, tối ưu lại lùi thành nút phụ', () => {
    expect(backendTripHeadline({ status: 'PLANNED', stopCount: 2, plans: plans(plan('8'), plan('9')) }, all)).toEqual({
      sub: { kind: 'awaitingApproval' }, primary: { kind: 'review', planId: '8' }, secondary: { kind: 'reoptimize' },
    })
  })

  test('đã duyệt: mở đúng bản đã duyệt', () => {
    expect(backendTripHeadline({ status: 'PLANNED', stopCount: 2, plans: plans(plan('9'), plan('8', { approved: true })) }, all)).toEqual({
      sub: { kind: 'approved' }, primary: { kind: 'openPlan', planId: '8' }, secondary: { kind: 'reoptimize' },
    })
  })

  test('mọi phương án lỗi thời: phải tối ưu lại', () => {
    expect(backendTripHeadline({ status: 'PLANNED', stopCount: 2, plans: plans(plan('8', { stale: true, approved: true })) }, all)).toEqual({
      sub: { kind: 'stale' }, primary: { kind: 'optimize' }, secondary: null,
    })
  })

  test('bản duyệt lỗi thời nhưng đã có lần chạy mới: chờ duyệt bản mới', () => {
    expect(backendTripHeadline({ status: 'PLANNED', stopCount: 2, plans: plans(plan('9'), plan('8', { stale: true, approved: true })) }, all).primary).toEqual({ kind: 'review', planId: '9' })
  })

  test('chưa đọc được phương án: không đoán việc kế', () => {
    expect(backendTripHeadline({ status: 'PLANNED', stopCount: 2, plans: undefined }, all)).toEqual({ sub: null, primary: null, secondary: null })
  })

  test('đọc phương án bị lỗi: vẫn còn lối vào Thiết lập tối ưu', () => {
    const failed = { status: 'PLANNED', stopCount: 2, plans: undefined, plansFailed: true } as const
    expect(backendTripHeadline(failed, all)).toEqual({ sub: null, primary: { kind: 'optimize' }, secondary: null })
    expect(backendTripHeadline(failed, none).primary).toBeNull()
    expect(backendTripHeadline({ ...failed, status: 'DRAFT' }, all).primary).toBeNull()
  })

  test('chuyến Nháp không tối ưu xếp hàng được: còn phương án cũ cũng không mời "Tối ưu lại"', () => {
    expect(backendTripHeadline({ status: 'DRAFT', stopCount: 2, plans: plans(plan('8')) }, all).secondary).toBeNull()
  })

  test('người chỉ xem: mở phương án, không có việc ghi nào', () => {
    expect(backendTripHeadline({ status: 'PLANNED', stopCount: 2, plans: plans(plan('8')) }, none)).toEqual({
      sub: { kind: 'awaitingApproval' }, primary: { kind: 'openPlan', planId: '8' }, secondary: null,
    })
    expect(backendTripHeadline({ status: 'DRAFT', stopCount: 0, plans: plans() }, none).primary).toBeNull()
  })
})

test('kho đã nhận chuyến: chỉ còn xem phương án đã duyệt', () => {
  for (const status of ['LOADING', 'IN_TRANSIT', 'DELIVERED'] as const) {
    expect(backendTripHeadline({ status, stopCount: 2, plans: plans(plan('9'), plan('8', { approved: true })) }, all)).toEqual({
      sub: null, primary: { kind: 'openPlan', planId: '8' }, secondary: null,
    })
  }
})

test('chuyến huỷ: không việc nào', () => {
  expect(backendTripHeadline({ status: 'CANCELLED', stopCount: 2, plans: plans(plan('8', { approved: true })) }, all)).toEqual({ sub: null, primary: null, secondary: null })
})

test('kho xếp xong thì dòng phụ nói đang chờ xuất phát; máy chủ không nói thì không có dòng phụ', () => {
  const trip = { status: 'LOADING', stopCount: 2, plans: { approvedPlanId: '7', plans: [{ id: '7', stale: false }] } } as const
  const can = { assign: true, optimize: true, approve: true }
  expect(backendTripHeadline({ ...trip, loadingCompleted: true }, can)).toMatchObject({ sub: { kind: 'loaded' }, primary: { kind: 'openPlan' } })
  expect(backendTripHeadline({ ...trip, loadingCompleted: false }, can).sub).toBeNull()
  expect(backendTripHeadline(trip, can).sub).toBeNull()
})
