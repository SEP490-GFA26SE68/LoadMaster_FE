import { clamp01, glide, smoothstep } from '../scene/easing'

/** Nhấc xong ở 20 % thời gian, bắt đầu trượt từ 15 %; ra tới ngoài cửa mới hạ và mờ. */
const LIFT_END = 0.2
const SLIDE_START = 0.15
const LOWER_START = 0.8
const FADE_START = 0.7

export type UnloadPose = { dx: number; dy: number; opacity: number }

/**
 * Chỗ của kiện đang rời thùng ở thời điểm `t` (0 → 1): nhấc khỏi mặt đỡ, trượt ra cửa sau, hạ xuống rồi mờ. Kiện không rời chỗ
 * (`distance` 0: lối ra bị chắn, hoặc giảm chuyển động) chỉ mờ dần tại chỗ. Chỉ là hình minh hoạ, không chứng minh lối ra.
 */
export function unloadPath(t: number, { distance, lift }: { distance: number; lift: number }): UnloadPose {
  const u = clamp01(t)
  if (distance === 0) return { dx: 0, dy: 0, opacity: 1 - u * u }
  const up = smoothstep(clamp01(u / LIFT_END)) - smoothstep(clamp01((u - LOWER_START) / (1 - LOWER_START)))
  const fade = clamp01((u - FADE_START) / (1 - FADE_START))
  return { dx: distance * glide((u - SLIDE_START) / (1 - SLIDE_START), 0.5), dy: lift * up, opacity: 1 - fade * fade }
}
