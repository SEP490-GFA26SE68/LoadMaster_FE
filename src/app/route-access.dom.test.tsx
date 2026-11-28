import { expect, test } from 'vitest'
import { isPublicRoute } from './route-access'

/**
 * Trang công khai là route ngoài `RequireAuth` của bảng route thật (`App.tsx`): khách chưa đăng nhập mở được. Trợ lý của người đã đăng nhập
 * (`AppAssistant`) đi tới đó là rời khung ứng dụng — nút trợ lý ở đó là nút công khai, bề mặt khác (`assistantSession.bind` đóng cuộc trò chuyện).
 * Đường dẫn không có màn (404) không phải trang công khai.
 */
test.each(['/gioi-thieu', '/bang-gia', '/bang-gia?goi=pro', '/chinh-sach-bao-mat', '/dieu-khoan-su-dung', '/phuong-an-mau', '/dang-nhap'])('%s is a public page', (path) => {
  expect(isPublicRoute(path)).toBe(true)
})

test.each(['/chuyen', '/chuyen/TRIP-001', '/chuyen/TRIP-001/phuong-an', '/kho?chuyen=42', '/tai-xe/diem-giao', '/goi-cuoc', '/ho-so', '/nen-tang/tro-ly-lumo'])('%s is inside the app', (path) => {
  expect(isPublicRoute(path)).toBe(false)
})

test.each(['/khong-co-man-nay', '/duyet'])('%s has no screen, so it is not a public page either', (path) => {
  expect(isPublicRoute(path)).toBe(false)
})
