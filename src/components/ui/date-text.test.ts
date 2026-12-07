import { expect, test } from 'vitest'
import { formatDateText, formatMonthText, parseDateText, parseMonthText, parseTimeText } from './date-text'

test('ngày gõ theo ngày / tháng / năm, không theo kiểu Mỹ', () => {
  expect(parseDateText('08/12/2026')).toBe('2026-12-08')
  expect(parseDateText('8/12/2026')).toBe('2026-12-08')
  expect(parseDateText(' 8-12-2026 ')).toBe('2026-12-08')
  expect(parseDateText('8.12.2026')).toBe('2026-12-08')
  expect(parseDateText('08122026')).toBe('2026-12-08')
  expect(parseDateText('2026-12-08')).toBe('2026-12-08')
})

test('ngày chưa đủ hay không có thật thì chưa có giá trị', () => {
  for (const text of ['', '08/12', '08/12/26', '31/02/2026', '29/02/2026', '00/12/2026', '08/13/2026', 'abc']) {
    expect(parseDateText(text), text).toBeNull()
  }
  expect(parseDateText('29/02/2028')).toBe('2028-02-29')
})

test('ngày chuẩn viết lại thành dd/mm/yyyy', () => {
  expect(formatDateText('2026-12-08')).toBe('08/12/2026')
  expect(formatDateText('')).toBe('')
})

test('giờ là giờ 24 giờ', () => {
  expect(parseTimeText('18:00')).toBe('18:00')
  expect(parseTimeText('9:5')).toBe('09:05')
  expect(parseTimeText('1800')).toBe('18:00')
  expect(parseTimeText('18h30')).toBe('18:30')
  expect(parseTimeText('7')).toBe('07:00')
  for (const text of ['', '24:00', '12:60', '6:00 PM', 'abc']) expect(parseTimeText(text), text).toBeNull()
})

test('tháng gõ theo tháng / năm', () => {
  expect(parseMonthText('12/2026')).toBe('2026-12')
  expect(parseMonthText('1/2027')).toBe('2027-01')
  expect(parseMonthText('122026')).toBe('2026-12')
  expect(parseMonthText('2026-12')).toBe('2026-12')
  for (const text of ['', '13/2026', '0/2026', '12/26']) expect(parseMonthText(text), text).toBeNull()
  expect(formatMonthText('2026-12')).toBe('12/2026')
})
