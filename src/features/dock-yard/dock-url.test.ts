import { expect, test } from 'vitest'
import { dayOf, tripOf, yardParams, yardSearch } from './dock-url'

const TODAY = '2026-09-14'
const params = (query: string) => new URLSearchParams(query)

test('ngày vắng, gõ sai hoặc không có thật đọc là hôm nay', () => {
  expect(dayOf(params(''), TODAY)).toBe(TODAY)
  expect(dayOf(params('ngay=homqua'), TODAY)).toBe(TODAY)
  expect(dayOf(params('ngay=2026-02-31'), TODAY)).toBe(TODAY)
  expect(dayOf(params('ngay=14/09/2026'), TODAY)).toBe(TODAY)
  expect(dayOf(params('ngay=2026-09-12'), TODAY)).toBe('2026-09-12')
})

test('mã chuyến vắng là chuỗi rỗng', () => {
  expect(tripOf(params('ngay=2026-09-12'))).toBe('')
  expect(tripOf(params('chuyen=TRIP-002'))).toBe('TRIP-002')
})

test('hôm nay không ghi ngày lên URL, tham số khác giữ nguyên', () => {
  const current = params('lang=en&ngay=2026-09-12&chuyen=TRIP-002')
  expect(yardParams(current, { day: TODAY, trip: '', today: TODAY }).toString()).toBe('lang=en')
  expect(yardSearch(current, { day: '2026-09-13', trip: 'TRIP 3', today: TODAY })).toBe('?lang=en&ngay=2026-09-13&chuyen=TRIP+3')
  expect(yardSearch(params(''), { day: TODAY, trip: '', today: TODAY })).toBe('')
  expect(current.toString()).toBe('lang=en&ngay=2026-09-12&chuyen=TRIP-002')
})
