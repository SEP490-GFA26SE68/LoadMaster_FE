import { DROP_MS } from './run-truck-boxes'

/** Thời lượng (ms) của sân khấu chạy tối ưu — cùng số với `run-stage.css`. */
export const SLIDE_MS = 500
export const MOVE_MS = 400
const EASE = 'cubic-bezier(0.2, 0, 0, 1)'

/**
 * Phần tử đã đứng ở chỗ mới; cho nó trượt từ chỗ cũ (`offset`, đơn vị SVG) về chỗ mới bằng Web Animations — chỉ `transform`, ngoài
 * React. Trình duyệt không có API này (jsdom), tab đang ẩn, hay không dời gì thì bỏ qua: phần tử đứng sẵn ở chỗ mới.
 */
export function slideFrom(element: Element | null, offset: { readonly x: number; readonly y: number }, duration = SLIDE_MS): void {
  if (element === null || typeof element.animate !== 'function' || document.hidden) return
  if (Math.abs(offset.x) < 0.1 && Math.abs(offset.y) < 0.1) return
  element.animate([{ transform: `translate(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px)` }, { transform: 'none' }], { duration, easing: EASE })
}

/**
 * Phần tử vừa có mặt rơi vào chỗ sau `delay` ms, cùng dáng với lớp `run-drop`. Không dùng lớp CSS cho kiện thật: cách xếp đổi thì thứ tự
 * vẽ đổi, React dời nút trong DOM và hoạt ảnh CSS sẽ chạy lại từ đầu.
 */
export function dropIn(element: Element | null, delay: number): void {
  if (element === null || typeof element.animate !== 'function' || document.hidden) return
  element.animate(
    [{ opacity: 0, transform: 'translate(0, -34px)' }, { opacity: 1, offset: 0.55 }, { opacity: 1, transform: 'none' }],
    { duration: DROP_MS, delay, easing: 'cubic-bezier(0.05, 0.7, 0.1, 1)', fill: 'backwards' },
  )
}
