/**
 * Cỡ điều khiển của màn trong khung ứng dụng mà máy tính bảng ở kho cũng mở (AGENTS mục 9, LM-096): máy bàn dùng chuột giữ 40 px,
 * máy có con trỏ cảm ứng lên 56 px và chữ 16 px. Không ép 56 px khi người dùng cầm chuột.
 */
export const TOUCH_CONTROL = 'pointer-coarse:h-14 pointer-coarse:text-body-lg'

/** Nút có nhãn dài được xuống dòng: cao theo chữ, tối thiểu 40 px — 56 px trên máy cảm ứng. */
export const TOUCH_WRAP_BUTTON = 'h-auto min-h-10 max-w-full whitespace-normal py-2 pointer-coarse:min-h-14 pointer-coarse:text-body-lg'

/** Nút chỉ có icon: 36 px trên máy bàn, 56 px trên máy cảm ứng. */
export const TOUCH_ICON_BUTTON = 'pointer-coarse:size-14'
