/** Thiết lập của `<Canvas>`: hằng số ngoài component, nên khung 3D vẽ lại không tạo object mới và R3F không cấu hình lại root. */

export const CANVAS_STYLE = { position: 'absolute', inset: 0 } as const
/** Khung không nhận thao tác (trang giới thiệu): con trỏ và cuộn trang đi xuyên qua. */
export const STATIC_CANVAS_STYLE = { ...CANVAS_STYLE, pointerEvents: 'none', touchAction: 'pan-y' } as const
/**
 * Khung không nhận thao tác (trang giới thiệu) không đo lại khi trang cuộn: R3F mặc định đo cả lúc cuộn, mỗi lần cuộn dừng là `top` đổi,
 * `setSize` chạy và cảnh vẽ thêm một khung dù không có gì đổi (kể cả khi khung đã khuất). Đổi cỡ vẫn đo qua ResizeObserver như cũ; không
 * gì trong viewer3d đọc `size.top` / `size.left` (sự kiện con trỏ dùng `offsetX` / `offsetY`).
 */
export const NO_SCROLL_RESIZE = { scroll: false } as const

export const GL_OPTIONS = { antialias: true, alpha: true, powerPreference: 'high-performance' } as const
export const CAMERA_POSITION: [number, number, number] = [8.5, 5.2, 7]

/** Độ sáng thêm của thùng ở xem trước form xe (`sceneMaterials`). */
export const SPEC_VIEW_LIFT = 2.2
/** Nhịp nghỉ của `PerfProbe` khi cảnh đứng yên: chính sách chất lượng đếm quãng nghỉ để nâng thử tier. */
export const REST_SAMPLE = { frameTimeMs: null, idle: true } as const
