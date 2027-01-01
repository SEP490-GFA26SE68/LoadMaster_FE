import { expect, test } from 'vitest'
import { readNumber } from './number-text'

test('đọc số có nhóm nghìn của cả hai ngôn ngữ, và số gõ liền', () => {
  expect(readNumber('5000')).toBe(5000)
  expect(readNumber('5.000')).toBe(5000)
  expect(readNumber('5,000')).toBe(5000)
  expect(readNumber('1.234.567')).toBe(1_234_567)
  expect(readNumber(' 5 000 ')).toBe(5000)
  expect(readNumber('5.000,25')).toBe(5000.25)
  expect(readNumber('5,000.25')).toBe(5000.25)
})

test('dấu ngăn không theo nhóm ba chữ số là dấu thập phân', () => {
  expect(readNumber('220,5')).toBe(220.5)
  expect(readNumber('220.5')).toBe(220.5)
  expect(readNumber('0,125')).toBe(0.125)
  expect(readNumber('-1')).toBe(-1)
})

test('ô trống hay chữ không đọc được là NaN: schema của form báo "Nhập số"', () => {
  for (const text of ['', '  ', 'abc', '1.2.3', '12,', '5.00.000']) expect(readNumber(text)).toBeNaN()
})
