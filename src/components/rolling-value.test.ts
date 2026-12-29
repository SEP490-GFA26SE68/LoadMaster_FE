import { describe, expect, it } from 'vitest'
import { parseRolling, rollingFrame, type RollingNumber } from './rolling-value'

const parsed = (text: string, locale: 'vi' | 'en' = 'vi'): RollingNumber => {
  const number = parseRolling(text, locale)
  if (number === null) throw new Error(`không đọc được ${text}`)
  return number
}

describe('đọc chuỗi số đã định dạng', () => {
  it.each([
    ['9.972', 'vi', 9972],
    ['87,4%', 'vi', 87.4],
    ['3.500.000 ₫', 'vi', 3_500_000],
    ['18,4 m³', 'vi', 18.4],
    ['7/', 'vi', 7],
    ['0', 'vi', 0],
    ['9,972', 'en', 9972],
    ['87.4%', 'en', 87.4],
    ['₫3,500,000', 'en', 3_500_000],
  ] as const)('%s (%s)', (text, locale, value) => {
    expect(parsed(text, locale).value).toBe(value)
  })

  it.each(['—', 'Không giới hạn', '14:30', '14/09/2026', '0912345678', 'TRIP-014', 'Còn 5', ''])('không lăn: "%s"', (text) => {
    expect(parseRolling(text, 'vi')).toBeNull()
  })
})

describe('chuỗi ở giữa lúc lăn', () => {
  it.each(['9.972', '87,4%', '3.500.000 ₫', '1234', '0,50'])('kết thúc đúng chuỗi gốc: %s', (text) => {
    expect(rollingFrame(parsed(text), 0, 1).text).toBe(text)
  })

  it('giữ dấu nghìn, số lẻ và đơn vị', () => {
    expect(rollingFrame(parsed('3.500.000 ₫'), 0, 0.5).text).toBe('3.062.500 ₫')
    expect(rollingFrame(parsed('80,0%'), 0, 0.5).text).toBe('70,0%')
    expect(rollingFrame(parsed('80.0%', 'en'), 0, 0.5).text).toBe('70.0%')
    expect(rollingFrame(parsed('900'), 1700, 0.5).text).toBe('1.000')
  })

  it('đi từ số đang hiện, không vượt giá trị mới', () => {
    const target = parsed('100')
    expect(rollingFrame(target, 200, 0)).toEqual({ value: 200, text: '200' })
    expect(rollingFrame(target, 200, 0.99).value).toBeGreaterThanOrEqual(100)
  })
})
