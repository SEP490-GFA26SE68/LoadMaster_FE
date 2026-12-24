import { describe, expect, test } from 'vitest'
import { arrangedRows, mergeDraft, moveStop, orderChanges, sameOrder, sameStops } from './stop-order-draft'

describe('mergeDraft', () => {
  test('giữ thứ tự bản nháp khi các điểm không đổi', () => {
    expect(mergeDraft(['c', 'a', 'b'], ['a', 'b', 'c'])).toEqual(['c', 'a', 'b'])
  })

  test('điểm vừa bị xoá khỏi chuyến rời bản nháp, điểm mới xếp cuối', () => {
    expect(mergeDraft(['c', 'a', 'b'], ['a', 'c', 'd'])).toEqual(['c', 'a', 'd'])
  })

  test('không có bản nháp thì là thứ tự đã lưu', () => {
    expect(mergeDraft(null, ['a', 'b'])).toEqual(['a', 'b'])
  })
})

describe('moveStop', () => {
  test('đưa một điểm lên trước hoặc ra sau một chỗ', () => {
    expect(moveStop(['a', 'b', 'c'], 'c', -1)).toEqual(['a', 'c', 'b'])
    expect(moveStop(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c'])
  })

  test('ở hai đầu hàng, hoặc mã lạ, thì thứ tự giữ nguyên', () => {
    expect(moveStop(['a', 'b'], 'a', -1)).toEqual(['a', 'b'])
    expect(moveStop(['a', 'b'], 'b', 1)).toEqual(['a', 'b'])
    expect(moveStop(['a', 'b'], 'z', 1)).toEqual(['a', 'b'])
  })
})

test('sameOrder so cả số điểm lẫn chỗ đứng', () => {
  expect(sameOrder(['a', 'b'], ['a', 'b'])).toBe(true)
  expect(sameOrder(['a', 'b'], ['b', 'a'])).toBe(false)
  expect(sameOrder(['a'], ['a', 'b'])).toBe(false)
})

test('sameStops chỉ so các điểm, không so chỗ đứng: thêm, bớt hay đổi một điểm là khác', () => {
  expect(sameStops(['a', 'b', 'c'], ['c', 'a', 'b'])).toBe(true)
  expect(sameStops(['a', 'b'], ['a', 'b', 'c'])).toBe(false)
  expect(sameStops(['a', 'b', 'c'], ['a', 'b'])).toBe(false)
  expect(sameStops(['a', 'b'], ['a', 'z'])).toBe(false)
})

test('orderChanges đặt thứ tự cũ và mới cạnh nhau, chỉ điểm đổi chỗ mới có dấu', () => {
  expect(orderChanges(['a', 'b', 'c', 'd'], ['c', 'b', 'a', 'd'])).toEqual([
    { number: 1, before: 'a', after: 'c', previous: 3, moved: true },
    { number: 2, before: 'b', after: 'b', previous: 2, moved: false },
    { number: 3, before: 'c', after: 'a', previous: 1, moved: true },
    { number: 4, before: 'd', after: 'd', previous: 4, moved: false },
  ])
})

test('orderChanges với đề xuất tuyến thiếu một điểm: chỗ trống là null, không bịa', () => {
  expect(orderChanges(['a', 'b'], ['b'])).toEqual([
    { number: 1, before: 'a', after: 'b', previous: 2, moved: true },
    { number: 2, before: 'b', after: null, previous: null, moved: true },
  ])
})

test('arrangedRows: số là lượt giao mới, điểm bị dời nhớ lượt đang lưu, điểm đứng yên không có dấu', () => {
  const rows = [
    { id: 'a', name: 'A', address: '', number: 1, packageCount: 2, weightKg: 10 },
    { id: 'b', name: 'B', address: '', number: 2 },
    { id: 'c', name: 'C', address: '', number: 3 },
  ]
  expect(arrangedRows(rows, ['b', 'a', 'c'])).toStrictEqual([
    { id: 'b', name: 'B', address: '', number: 1, savedNumber: 2 },
    { id: 'a', name: 'A', address: '', number: 2, savedNumber: 1, packageCount: 2, weightKg: 10 },
    { id: 'c', name: 'C', address: '', number: 3 },
  ])
  // Bản nháp còn mã của một điểm vừa rời chuyến thì bỏ qua mã đó
  expect(arrangedRows(rows, ['z', 'c']).map((row) => row.id)).toEqual(['c'])
})
