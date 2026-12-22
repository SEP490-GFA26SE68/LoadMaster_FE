import { clamp01 } from './easing'

/** Cửa sau nặng: nhích chậm, quay nhanh dần, quá đà dưới 3 % rồi về chỗ. */
export const DOOR_SWING_MS = 800
/** Cánh thứ hai mở sau cánh thứ nhất chừng này (phần của cả lượt). */
export const SECOND_LEAF_DELAY = 0.18
/** Lần vẽ đầu cửa đang hé chừng này góc mở, đủ để thấy cửa mở mà không che kiện đầu tiên. */
export const DOOR_AJAR = 0.35

const OVERSHOOT = 0.9

/** Phần góc mở (0 → 1) ở thời điểm `t` (0 → 1); `delay` là phần thời gian đứng chờ lúc đầu. */
export function doorSwing(t: number, delay = 0): number {
  const u = clamp01((t - delay) / (1 - delay))
  if (u <= 0) return 0
  if (u >= 1) return 1
  const back = u * u * (1.5 - 0.5 * u) - 1
  return 1 + (OVERSHOOT + 1) * back ** 3 + OVERSHOOT * back ** 2
}

/** Cánh mở `side` −1 đi trước, cánh `side` +1 theo sau. */
export const leafDelay = (side: number) => (side > 0 ? SECOND_LEAF_DELAY : 0)
