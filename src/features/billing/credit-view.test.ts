import { describe, expect, test } from 'vitest'
import { truckFill } from '@/components/plan/plan-load'
import { balanceLoad, runsLeft } from './credit-view'

describe('balanceLoad', () => {
  const fill = (balance: number, monthly: number | null, unlimited = false) => {
    const load = balanceLoad({ balance, unlimited }, monthly)
    return load === null ? null : truckFill(load)
  }

  test('số kiện theo phần credit còn lại của kỳ; còn chút ít vẫn thấy một kiện, hết sạch thì thùng rỗng', () => {
    expect(fill(5000, 10_000)).toEqual({ inside: 27, spill: 0 })
    expect(fill(10_000, 10_000)).toEqual({ inside: 54, spill: 0 })
    expect(fill(2, 3000)).toEqual({ inside: 1, spill: 0 })
    expect(fill(0, 3000)).toEqual({ inside: 0, spill: 0 })
  })

  test('nạp thêm quá mức của kỳ: thùng đầy và có kiện tràn', () => {
    expect(fill(12_500, 10_000)).toEqual({ inside: 54, spill: 1 })
  })

  test('không giới hạn: thùng đầy, không kiện tràn; không có mức của kỳ thì không vẽ', () => {
    expect(fill(0, null, true)).toEqual({ inside: 54, spill: 0 })
    expect(fill(5, null)).toBeNull()
    expect(fill(5, 0)).toBeNull()
  })
})

describe('runsLeft', () => {
  test('làm tròn xuống: lẻ credit không đủ một lần chạy thì không tính', () => {
    expect(runsLeft(9972, 2)).toBe(4986)
    expect(runsLeft(7, 3)).toBe(2)
    expect(runsLeft(1, 2)).toBe(0)
  })

  test('giá không dùng được thì không có con số nào', () => {
    expect(runsLeft(100, 0)).toBeNull()
    expect(runsLeft(100, Number.NaN)).toBeNull()
  })
})
