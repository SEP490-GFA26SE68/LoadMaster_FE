import { MAX_INSET_SHARE, NO_INSETS, type Insets } from '../scene/frame-fit'

export type Box = { left: number; top: number; right: number; bottom: number }

/** `panel` bảng điểm giao bên trái · `corner` hàng nút góc dưới · `column` cột thẻ kiện nổi bên phải. */
export type HudBoxes = { panel: Box | null; corner: Box | null; column: Box | null }

/** Phần tử `display: none` đo ra hộp rỗng. */
const shown = (box: Box | null): box is Box => box !== null && box.right > box.left

/** Khoảng hở giữa phần nổi và hình, bằng lề của chính HUD. */
const GAP_PX = 12

/**
 * Phần khung 3D mà HUD của Planner che. Các hộp đo cùng một hệ toạ độ (`getBoundingClientRect`).
 * Khung hẹp mà bảng hay cột chiếm quá `MAX_INSET_SHARE` bề ngang thì không chừa: chừa ra thì xe nhỏ hơn là bị che.
 */
export function hudInsetsOf(stage: Box, { panel, corner, column }: HudBoxes): Insets {
  const widest = (stage.right - stage.left) * MAX_INSET_SHARE
  const side = (px: number) => (px <= widest ? px : 0)
  return {
    ...NO_INSETS,
    left: shown(panel) ? side(Math.ceil(panel.right - stage.left + GAP_PX)) : 0,
    right: shown(column) ? side(Math.ceil(stage.right - column.left + GAP_PX)) : 0,
    bottom: shown(corner) ? Math.ceil(stage.bottom - corner.top + GAP_PX) : 0,
  }
}
