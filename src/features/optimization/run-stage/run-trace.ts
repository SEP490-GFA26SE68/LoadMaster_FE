/**
 * Đường kết quả của hộp chạy tối ưu: mỗi điểm là số của **cách xếp tốt nhất** ở một lần đọc. Máy chủ gửi `trace` thì dùng của máy chủ;
 * không thì web tự gom từ các lần đọc (`appendSample`). Đường vẽ bậc thang, không nội suy: giữa hai điểm chưa có cách nào khác. Thuần.
 */
export type RunSample = {
  readonly atMs: number
  readonly placed: number | null
  readonly volumePercent: number | null
  readonly usedLengthCm: number | null
}
export type TracePoint = { readonly atMs: number; readonly value: number }
/** Một đường chỉ kể một đại lượng: số kiện khi chưa xếp đủ, chiều dài đã dùng khi đã đủ kiện. */
export type RunTraceSeries = { readonly metric: 'placed' | 'usedLength'; readonly points: readonly TracePoint[] }

export const MAX_SAMPLES = 120

/** Thêm một lần đọc; trùng số với điểm trước, lùi giờ hay chưa có cách xếp nào thì trả đúng mảng cũ (không vẽ lại gì). */
export function appendSample(samples: readonly RunSample[], sample: RunSample): readonly RunSample[] {
  if (sample.placed === null) return samples
  const last = samples[samples.length - 1]
  if (last !== undefined) {
    if (sample.atMs < last.atMs) return samples
    if (last.placed === sample.placed && last.volumePercent === sample.volumePercent && last.usedLengthCm === sample.usedLengthCm) return samples
  }
  const next = [...samples, sample]
  // Quá trần: thưa bớt nửa cũ, giữ điểm đầu và mọi điểm mới
  return next.length <= MAX_SAMPLES ? next : next.filter((_, index) => index === 0 || index % 2 === 0 || index >= next.length / 2)
}

function distinct(points: readonly TracePoint[]): TracePoint[] {
  return points.filter((point, index) => index === 0 || point.value !== points[index - 1]!.value)
}

/** Đường để vẽ; `null` khi chưa có hai mức khác nhau (một điểm không kể được gì). */
export function traceSeries(samples: readonly RunSample[], totalPackages: number): RunTraceSeries | null {
  if (totalPackages > 0) {
    const lengths = distinct(samples.flatMap(({ atMs, placed, usedLengthCm }) =>
      placed !== null && placed >= totalPackages && usedLengthCm !== null ? [{ atMs, value: usedLengthCm }] : []))
    if (lengths.length >= 2) return { metric: 'usedLength', points: lengths }
  }
  const placed = distinct(samples.flatMap(({ atMs, placed: value }) => (value === null ? [] : [{ atMs, value }])))
  return placed.length >= 2 ? { metric: 'placed', points: placed } : null
}

const AXIS_SECONDS = [10, 20, 30, 45, 60, 90, 120, 180, 240, 300, 420, 600, 900] as const

/** Cuối trục thời gian: nấc tròn đầu tiên đủ dài, để đường không co giãn ở mỗi lần đọc. */
export function axisEndMs(elapsedMs: number): number {
  const step = AXIS_SECONDS.find((seconds) => elapsedMs <= seconds * 1000)
  return step !== undefined ? step * 1000 : Math.ceil(elapsedMs / 600_000) * 600_000
}

const short = (value: number) => String(Math.round(value * 10) / 10)

/** Thuộc tính `d`: đi ngang tới lúc có số mới rồi mới đổi mức, kéo ngang tới `untilMs` (lần đọc gần nhất). Số lớn ở trên. */
export function stepPath(series: RunTraceSeries, { width, height, untilMs }: { width: number; height: number; untilMs: number }): string {
  const values = series.points.map((point) => point.value)
  const low = Math.min(...values)
  const range = Math.max(...values) - low
  const end = axisEndMs(Math.max(untilMs, series.points[series.points.length - 1]!.atMs))
  const x = (atMs: number) => short((atMs / end) * width)
  const y = (value: number) => short(range === 0 ? height / 2 : height - ((value - low) / range) * height)
  const [first, ...rest] = series.points
  const steps = rest.map((point) => `H${x(point.atMs)}V${y(point.value)}`).join('')
  const lastX = x(series.points[series.points.length - 1]!.atMs)
  const tail = x(untilMs)
  return `M${x(first!.atMs)} ${y(first!.value)}${steps}${Number(tail) > Number(lastX) ? `H${tail}` : ''}`
}
