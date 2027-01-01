import type { JobProgress } from '../job-progress-dto'

/** Số kiện, phần trăm và chiều dài của **cùng một cách xếp**. */
export type BestSample = { readonly placed: number | null; readonly volumePercent: number | null; readonly usedLengthCm: number | null }

const NOTHING: BestSample = { placed: null, volumePercent: null, usedLengthCm: null }

/**
 * Cách xếp tốt nhất tới lúc này. `bestPlacedCount` và `bestVolumePercent` của máy chủ là hai số lớn nhất **độc lập**, có thể thuộc hai
 * cách khác nhau, nên lấy điểm cuối của `trace` trước, rồi tới số của vòng tìm lúc đang tìm; chỉ khi máy chủ không gửi hai thứ đó (máy
 * chủ cũ, bước dựng) mới đọc các trường rời. Thuần.
 */
export function bestSample(progress: JobProgress | null | undefined): BestSample {
  if (!progress) return NOTHING
  const last = progress.trace?.[progress.trace.length - 1]
  if (last !== undefined) return { placed: last.placed, volumePercent: last.volumePercent, usedLengthCm: last.usedLengthCm }
  const { search } = progress
  if (progress.stage === 'IMPROVING' && search !== undefined && search.placed !== null) {
    return { placed: search.placed, volumePercent: search.volumePercent, usedLengthCm: search.usedLengthCm }
  }
  return { placed: progress.bestPlacedCount, volumePercent: progress.bestVolumePercent, usedLengthCm: progress.bestUsedLengthCm ?? null }
}
