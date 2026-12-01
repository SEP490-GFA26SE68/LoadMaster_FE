/** Ô nhập và nút cao 56px, chữ 16px khi con trỏ là ngón tay (máy tính bảng ở kho, điện thoại của tài xế). */
export const TOUCH_CONTROL = 'pointer-coarse:h-14 pointer-coarse:text-body-lg'

/** Lỗi kho trả về khi lưu, ví dụ phiên đã hết — cùng kiểu với hộp thoại tài khoản của quản trị. */
export const FORM_ALERT = 'rounded-md border border-badge-danger-border bg-badge-danger-bg px-3 py-2 text-badge-danger-fg'

/** Câu mô tả cạnh tiêu đề thẻ form (V2.3: thẻ có đầu `CardHeader`, hai thẻ độc lập, không đánh số). Nhận 16px từ vỏ màn khi con trỏ là ngón tay. */
export const SECTION_TEXT = 'text-ink-3 pointer-coarse:text-body-lg'

/** Liên kết chữ trong thẻ của Hồ sơ ("Quên mật khẩu?", "Mở Thông tin công ty"). */
export const PROFILE_LINK =
  'inline-flex min-h-11 items-center self-start rounded-sm text-primary hover:text-primary-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:min-h-14 pointer-coarse:text-body-lg'
