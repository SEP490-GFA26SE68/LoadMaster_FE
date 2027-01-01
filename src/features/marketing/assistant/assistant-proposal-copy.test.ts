import { beforeAll, expect, test } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { createTranslator, dataErrorMessage, loadLocale, type TFunction } from '@/lib/i18n'

/**
 * Lời của thẻ đề xuất. Tiếng Việt do các test DOM của thẻ kiểm; ở đây là tiếng Anh, gọi đúng như phần còn lại của app: "delivery requirement(s)"
 * (không phải "request"), "stop order", "route", "load plan", "outdated", Draft / Planned.
 */
let en: TFunction

beforeAll(async () => {
  await loadLocale('en')
  en = createTranslator('en')
})

test('the title and the result count delivery requirements, singular and plural', () => {
  expect(en('assistant.proposal.title', { count: 1, trip: 'TRIP-1' })).toBe('Add 1 delivery requirement to trip TRIP-1')
  expect(en('assistant.proposal.title', { count: 3, trip: 'TRIP-1' })).toBe('Add 3 delivery requirements to trip TRIP-1')
  expect(en('assistant.proposal.done', { count: 1, done: 1, total: 1, trip: 'TRIP-1' })).toBe('Added 1 of 1 delivery requirement to trip TRIP-1.')
  expect(en('assistant.proposal.done', { count: 3, done: 2, total: 3, trip: 'TRIP-1' })).toBe('Added 2 of 3 delivery requirements to trip TRIP-1.')
})

test('the time the card was prepared', () => {
  expect(en('assistant.proposal.preparedAt', { time: '14:05' })).toBe('Prepared at 14:05')
})

/**
 * `INVALID_DELIVERY_REQUIREMENT_TRANSITION` trên thẻ: máy chủ trả mã này khi yêu cầu không còn chờ xếp chuyến hay đã có chuyến / điểm giao — chuyến khác,
 * **chính chuyến này** (thẻ khác hay người khác vừa đưa vào), hay đã lên đường — nên câu của thẻ không nói "chuyến khác". Câu chung của `apiErrors` không đổi.
 */
test('the line of a requirement that is no longer waiting is true whichever trip it is on, and the general sentence is untouched', () => {
  expect(en('assistant.proposal.notWaiting')).toBe('This delivery requirement is no longer waiting for a trip. It may already be on a trip, this one included.')
  expect(dataErrorMessage(new ApiError('INVALID_DELIVERY_REQUIREMENT_TRANSITION', { status: 400 }), en)).toBe('The delivery requirement cannot move to this status.')
})

test('both warnings say what is lost: the confirmed stop order, the route, the load plan (outdated), and the trip going back to Draft', () => {
  expect(en('assistant.proposal.backToDraft')).toBe(
    'The trip is Planned. Adding delivery requirements discards the confirmed stop order and the route, makes the load plan outdated (confirm the order, optimize and approve again) and moves the trip back to Draft.',
  )
  expect(en('assistant.proposal.mayBackToDraft')).toBe(
    'If the stop order is already confirmed or the trip has a load plan, adding delivery requirements discards the confirmed order and the route, makes the plan outdated and moves the trip back to Draft.',
  )
})

test('the 3D view with edits, and the lines that failed or were not sent', () => {
  // Đúng cho cả hai ca: đang ở chế độ Chỉnh sửa (chưa có bản chỉnh) hay đã bấm Xem mà bản chỉnh còn đó
  expect(en('assistant.proposal.editsPending')).toBe(
    'The 3D view is in Edit mode or has unapproved edits. Approve or undo the edits, press View, then press again.',
  )
  expect(en('assistant.proposal.lineName', { customer: 'An Phat', destination: 'Binh Duong' })).toBe('An Phat (Binh Duong)')
  expect(en('assistant.proposal.lineUnsent', { customer: 'An Phat' })).toBe('An Phat: not sent.')
  expect(en('assistant.proposal.lineFailed', { customer: 'An Phat', message: 'Boom.' })).toBe('An Phat: Boom.')
})
