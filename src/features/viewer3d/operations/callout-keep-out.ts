import type { ScreenRect } from '../scene/callout-layout'
import type { Box } from './hud-insets'

/**
 * Phần khung 3D mà nhãn neo không được đè lên: các hộp HUD đang nổi trên khung, đổi từ toạ độ của trang (`getBoundingClientRect`) sang
 * hình chữ nhật theo tâm của `callout-layout`. Hộp ẩn (`display: none` đo ra rỗng) và phần nằm ngoài khung bị bỏ.
 */
export function calloutKeepOut(stage: Box, boxes: readonly Box[]): ScreenRect[] {
  const rects: ScreenRect[] = []
  for (const box of boxes) {
    const left = Math.max(box.left, stage.left), right = Math.min(box.right, stage.right)
    const top = Math.max(box.top, stage.top), bottom = Math.min(box.bottom, stage.bottom)
    if (right <= left || bottom <= top) continue
    rects.push({ x: (left + right) / 2 - stage.left, y: (top + bottom) / 2 - stage.top, width: right - left, height: bottom - top })
  }
  return rects
}

/** Hai lần đo cho cùng một vùng — HUD báo mà không hộp nào đổi thì khung đang nghỉ không cần vẽ lại. */
export function sameKeepOut(before: readonly ScreenRect[], after: readonly ScreenRect[]): boolean {
  return before.length === after.length && before.every((rect, index) => {
    const other = after[index]!
    return rect.x === other.x && rect.y === other.y && rect.width === other.width && rect.height === other.height
  })
}
