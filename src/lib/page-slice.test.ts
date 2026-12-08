import { expect, test } from 'vitest'
import { pageOfIndex, pageSlice } from './page-slice'

test('mỗi trang 10 kiện, trang cuối lấy phần còn lại', () => {
  const list = Array.from({ length: 23 }, (_, i) => i + 1)
  expect(pageSlice(list, 1)).toMatchObject({ items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], page: 1, pages: 3, from: 1, to: 10, total: 23 })
  expect(pageSlice(list, 3)).toMatchObject({ items: [21, 22, 23], page: 3, pages: 3, from: 21, to: 23, total: 23 })
  expect(pageSlice(list, 9).page).toBe(3)
  expect(pageSlice([], 1)).toMatchObject({ items: [], page: 1, pages: 1, from: 0, to: 0, total: 0 })
})

test('trang chứa kiện đang xếp', () => {
  expect(pageOfIndex(0)).toBe(1)
  expect(pageOfIndex(9)).toBe(1)
  expect(pageOfIndex(10)).toBe(2)
  expect(pageOfIndex(135)).toBe(14)
})
