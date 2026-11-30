import { describe, expect, test } from 'vitest'

import { parsePenaltyAmount, penaltyFormErrors } from './DriverPenaltyDialog'

describe('ô tiền phạt', () => {
  test('nhận số có dấu chấm ngăn nghìn như người Việt hay gõ', () => {
    expect(parsePenaltyAmount('50.000')).toBe(50_000)
    expect(parsePenaltyAmount('1.250.000')).toBe(1_250_000)
    expect(parsePenaltyAmount(' 50000 ')).toBe(50_000)
    expect(penaltyFormErrors('50.000', 'Giao trễ')).toEqual({})
  })

  test('số lẻ, số âm hay chữ thì nói đúng điều cần sửa', () => {
    expect(parsePenaltyAmount('100.5')).toBeNull()
    expect(penaltyFormErrors('100.5', 'x')).toEqual({ amount: 'payroll.penalty.amountInvalid' })
    expect(penaltyFormErrors('-1', 'x')).toEqual({ amount: 'payroll.penalty.amountInvalid' })
  })

  test('quá 13 chữ số (giới hạn của máy chủ) có câu riêng', () => {
    expect(penaltyFormErrors('12345678901234', 'x')).toEqual({ amount: 'payroll.penalty.amountTooLarge' })
    expect(penaltyFormErrors('1234567890123', 'x')).toEqual({})
  })
})
