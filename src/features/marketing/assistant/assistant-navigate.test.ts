import { expect, test, vi } from 'vitest'
import { pageToOpen } from './assistant-navigate'

type Input = Parameters<typeof pageToOpen>[0]

/**
 * Lumo tự mở màn người dùng vừa bảo mở: chỉ khi mọi chốt cùng qua — còn lệnh mở, đường dẫn trong app mà vai trò mở được, người dùng vẫn
 * đang ở màn lúc hỏi, khung chat còn dựng và còn mở, Planner không đang Chỉnh sửa, và chưa ở màn đó. Một chốt trượt thì không mở gì (liên
 * kết dưới câu trả lời vẫn còn).
 */
const BASE: Input = { navigate: { label: 'Chuyến hàng', to: '/chuyen' }, canOpen: () => true, askedAt: '/giam-sat', here: '/giam-sat', panelOpen: true, editing: false }

test.each<[string, Partial<Input>, string | null]>([
  ['mở màn được bảo mở', {}, '/chuyen'],
  ['không có lệnh mở', { navigate: null }, null],
  ['vai trò không mở được', { canOpen: () => false }, null],
  ['đang ở màn đó', { askedAt: '/chuyen', here: '/chuyen' }, null],
  ['người dùng đã sang màn khác', { here: '/doi-xe' }, null],
  ['khung chat đã bị gỡ', { here: null }, null],
  ['khung chat đã đóng', { panelOpen: false }, null],
  ['Planner đang Chỉnh sửa', { editing: true }, null],
  ['đường dẫn ngoài app', { navigate: { label: 'x', to: 'https://evil.vn' } }, null],
  ['không có nhãn', { navigate: { label: '  ', to: '/chuyen' } }, null],
  ['đích có query thì không phải màn đang đứng', { askedAt: '/chuyen', here: '/chuyen', navigate: { label: 'Chuyến', to: '/chuyen?trang=2' } }, '/chuyen?trang=2'],
])('%s', (_name, patch, expected) => {
  expect(pageToOpen({ ...BASE, ...patch })).toBe(expected)
})

test('hỏi quyền mở đúng đường dẫn máy chủ trả', () => {
  const canOpen = vi.fn(() => true)
  pageToOpen({ ...BASE, canOpen })
  expect(canOpen).toHaveBeenCalledExactlyOnceWith('/chuyen')
})
