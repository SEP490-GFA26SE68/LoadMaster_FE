/**
 * Lúc này có được chạy một chuyển động ngắn bằng Web Animations hay `requestAnimationFrame` không. Môi trường không có `matchMedia` hay
 * `element.animate` (jsdom), người xem chọn giảm chuyển động và tab đang ẩn: không — nơi gọi đặt thẳng trạng thái cuối.
 */
export function motionAllowed(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  if (typeof Element.prototype.animate !== 'function') return false
  return !document.hidden && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** `--ease-standard` cho Web Animations (không đọc được biến CSS). */
export const EASE_STANDARD = 'cubic-bezier(0.2, 0, 0, 1)'
