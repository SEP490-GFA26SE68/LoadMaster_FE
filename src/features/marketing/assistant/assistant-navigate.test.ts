import { expect, test, vi } from 'vitest'
import { pageToOpen } from './assistant-navigate'

type Input = Parameters<typeof pageToOpen>[0]

/**
 * Lumo tự mở màn người dùng vừa bảo mở: chỉ khi mọi chốt cùng qua — còn lệnh mở, đường dẫn trong app mà vai trò mở được, người dùng vẫn
 * đang ở màn lúc hỏi, khung chat còn dựng và còn mở, Planner không đang Chỉnh sửa, và chưa ở màn đó. Một chốt trượt thì không mở gì (liên
 * kết dưới câu trả lời vẫn còn).
 */
const BASE: Input = { navigate: { label: 'Chuyến hàng', to: '/chuyen' }, canOpen: () => true, leavesApp: () => false, askedAt: '/giam-sat', here: '/giam-sat', hereSearch: '', panelOpen: true, editing: false }

test.each<[string, Partial<Input>, string | null]>([
  ['mở màn được bảo mở', {}, '/chuyen'],
  ['không có lệnh mở', { navigate: null }, null],
  ['vai trò không mở được', { canOpen: () => false }, null],
  ['đang ở màn đó', { askedAt: '/chuyen', here: '/chuyen' }, null],
  ['người dùng đã sang màn khác', { here: '/doi-xe' }, null],
  ['khung chat đã bị gỡ', { here: null }, null],
  ['khung chat đã đóng', { panelOpen: false }, null],
  ['Planner đang Chỉnh sửa', { editing: true }, null],
  // Trang công khai là bề mặt khác của trợ lý: sang đó là mất cuộc trò chuyện (`assistantSession.bind`), nên không tự mở — liên kết vẫn còn
  ['đích rời khung ứng dụng (trang công khai)', { leavesApp: () => true }, null],
  ['đường dẫn ngoài app', { navigate: { label: 'x', to: 'https://evil.vn' } }, null],
  ['không có nhãn', { navigate: { label: '  ', to: '/chuyen' } }, null],
  ['đích có query thì không phải màn đang đứng', { askedAt: '/chuyen', here: '/chuyen', navigate: { label: 'Chuyến', to: '/chuyen?trang=2' } }, '/chuyen?trang=2'],
  // `/kho?chuyen=42` (phiên đang tải) không phải `/kho` (danh sách chuyến): đích trơn chỉ là "đang ở đó" khi màn bây giờ không có query
  ['màn bây giờ có query: đích trơn là màn khác', { askedAt: '/kho', here: '/kho', hereSearch: '?chuyen=42', navigate: { label: 'Kho', to: '/kho' } }, '/kho'],
  ['màn bây giờ có query: đúng đích đó thì đang ở đó', { askedAt: '/kho', here: '/kho', hereSearch: '?chuyen=42', navigate: { label: 'Chuyến 42', to: '/kho?chuyen=42' } }, null],
  ['màn bây giờ có query: chỉ so đường dẫn với màn lúc hỏi', { askedAt: '/kho', here: '/giam-sat', hereSearch: '?chuyen=42', navigate: { label: 'Kho', to: '/kho' } }, null],
])('%s', (_name, patch, expected) => {
  expect(pageToOpen({ ...BASE, ...patch })).toBe(expected)
})

// Màn chuyến mở bằng mã số (`/chuyen/14`) và bằng mã chuyến là cùng một màn: nơi gọi tự nói "đang ở đó" qua `isThere`
test.each<[string, Partial<Input>, string | null]>([
  ['isThere nói đang ở đó', { askedAt: '/chuyen/14', here: '/chuyen/14', navigate: { label: 'Mở chuyến', to: '/chuyen/TRIP-1' }, isThere: (path) => path === '/chuyen/14' }, null],
  ['isThere nói chưa ở đó', { askedAt: '/chuyen/14/toi-uu', here: '/chuyen/14/toi-uu', navigate: { label: 'Mở chuyến', to: '/chuyen/TRIP-1' }, isThere: (path) => path === '/chuyen/14' }, '/chuyen/TRIP-1'],
  ['không có isThere thì như trước', { askedAt: '/chuyen/14', here: '/chuyen/14', navigate: { label: 'Mở chuyến', to: '/chuyen/TRIP-1' } }, '/chuyen/TRIP-1'],
])('%s', (_name, patch, expected) => {
  expect(pageToOpen({ ...BASE, ...patch })).toBe(expected)
})

test('hỏi quyền mở đúng đường dẫn máy chủ trả', () => {
  const canOpen = vi.fn(() => true)
  pageToOpen({ ...BASE, canOpen })
  expect(canOpen).toHaveBeenCalledExactlyOnceWith('/chuyen')
})
