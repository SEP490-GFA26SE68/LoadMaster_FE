/** Khung dài hơn chừng này là khung giật: mắt thấy hình khựng lại. */
export const LONG_FRAME_MS = 50
/** Mẫu ít khung hơn chừng này không có p95: 95 % của 19 khung chính là khung dài nhất, một lần khựng sẽ nói thay cả mẫu. */
export const P95_MIN_FRAMES = 20

export type FrameStats = {
  /** Trung bình của mẫu; `null` khi không có khoảng nào. */
  frameTimeMs: number | null
  /** 95 % số khung nhanh hơn hoặc bằng số này (hạng gần nhất, không nội suy); `null` khi mẫu dưới `P95_MIN_FRAMES` khung. */
  p95Ms: number | null
  longFrames: number
}

/** Tóm tắt các khoảng giữa hai khung liên tiếp của một mẫu. */
export function frameStats(intervals: readonly number[]): FrameStats {
  const count = intervals.length
  if (count === 0) return { frameTimeMs: null, p95Ms: null, longFrames: 0 }
  return {
    frameTimeMs: intervals.reduce((sum, ms) => sum + ms, 0) / count,
    p95Ms: count < P95_MIN_FRAMES ? null : intervals.toSorted((a, b) => a - b)[Math.ceil(count * 0.95) - 1]!,
    longFrames: intervals.filter((ms) => ms > LONG_FRAME_MS).length,
  }
}
