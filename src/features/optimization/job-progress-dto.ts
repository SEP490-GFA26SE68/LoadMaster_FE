import { PLAN_ALGORITHMS } from './plan-algorithm-codes'
import type { RunSample } from './run-stage/run-trace'

/**
 * Tiến trình của một lần chạy tối ưu máy chủ (`elapsedMs`, `progress` của `GET /api/trips/optimization-jobs/{jobId}`) và phép đổi sang
 * kiểu của app. Máy chủ cũ không trả hai trường này: mọi trường vắng là `null`, màn bỏ phần đó. Giá trị lạ (bước, thuật toán chưa có tên
 * trong từ điển, số âm, số không hữu hạn) bị bỏ riêng phần đó, không làm hỏng cả tiến trình. Các trường của máy chủ mới (`layoutsPlanned`
 * trở đi) **vắng hẳn** khi máy chủ không gửi — màn bỏ dòng tương ứng. Chỉ `load-plan-dto.ts` import. Hàm thuần.
 */

/** Bước của dịch vụ tối ưu, theo thứ tự chạy. */
export const JOB_STAGES = ['BUILDING', 'IMPROVING', 'SELECTING', 'SAVING'] as const
export type JobStage = (typeof JOB_STAGES)[number]

/** Thuật toán có tên ở `serverPlans.algorithms.plan`; mã khác bị bỏ. */
export type ProgressAlgorithm = (typeof PLAN_ALGORITHMS)[number]

/** Việc máy chủ làm thêm trong một bước: đã chọn xong phương án, đang thử xe nhỏ hơn. */
export const JOB_ACTIVITIES = ['SMALLER_VEHICLE'] as const
export type JobActivity = (typeof JOB_ACTIVITIES)[number]

type JobSearchDto = {
  readonly evaluations?: number | null
  readonly elapsedSec?: number | null
  readonly budgetSec?: number | null
  readonly placed?: number | null
  readonly volumePercent?: number | string | null
  readonly usedLengthCm?: number | string | null
}

export type JobProgressDto = {
  readonly stage?: string | null
  readonly algorithm?: string | null
  readonly layoutsTried?: number | null
  readonly totalPackages?: number | null
  readonly bestPlacedCount?: number | null
  readonly bestVolumePercent?: number | string | null
  readonly updatedAt?: string | null
  readonly layoutsPlanned?: number | null
  readonly bestUsedLengthCm?: number | string | null
  readonly activity?: string | null
  readonly search?: JobSearchDto | null
  /** Tối đa 40 điểm `[giây, số kiện, %, cm]`, thêm khi có cách xếp tốt hơn. */
  readonly trace?: readonly unknown[] | null
  /** Tăng mỗi lần máy chủ ghi một cách xếp thật mới (`GET …/best-layout`). */
  readonly layoutSeq?: number | null
}

/** Vòng tìm đang chạy: số lượt đã thử, giây tìm kiếm so với ngân sách, và ba số của cách tốt nhất (`null` khi chưa có). */
export type JobSearch = {
  readonly evaluations: number
  readonly elapsedSec: number
  readonly budgetSec: number
  readonly placed: number | null
  readonly volumePercent: number | null
  readonly usedLengthCm: number | null
}

export type JobProgress = {
  readonly stage: JobStage | null
  readonly algorithm: ProgressAlgorithm | null
  readonly layoutsTried: number | null
  readonly totalPackages: number | null
  /** Kiện xếp được của cách xếp tốt nhất tới lúc này; `null` tới khi có cách xếp đầu tiên. Không vượt `totalPackages`. */
  readonly bestPlacedCount: number | null
  /** 0–100; `null` tới khi có cách xếp đầu tiên. */
  readonly bestVolumePercent: number | null
  /** Số trình tự xếp thử của bước dựng. */
  readonly layoutsPlanned?: number
  readonly bestUsedLengthCm?: number
  readonly activity?: JobActivity
  readonly search?: JobSearch
  readonly trace?: readonly RunSample[]
  readonly layoutSeq?: number
}

function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null
}

function percent(value: unknown): number | null {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof number === 'number' && Number.isFinite(number) && number >= 0 && number <= 100 ? number : null
}

function amount(value: unknown): number | null {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof number === 'number' && Number.isFinite(number) && number >= 0 ? number : null
}

const positive = (value: number | null): number | null => (value !== null && value > 0 ? value : null)

function placedOf(value: unknown, total: number | null): number | null {
  const placed = count(value)
  return placed !== null && (total === null || placed <= total) ? placed : null
}

function searchOf(dto: JobSearchDto | null | undefined, total: number | null): JobSearch | null {
  if (dto === null || dto === undefined || typeof dto !== 'object') return null
  const evaluations = count(dto.evaluations)
  const elapsedSec = amount(dto.elapsedSec)
  const budgetSec = positive(amount(dto.budgetSec))
  if (evaluations === null || elapsedSec === null || budgetSec === null) return null
  return {
    evaluations, elapsedSec, budgetSec,
    placed: placedOf(dto.placed, total), volumePercent: percent(dto.volumePercent), usedLengthCm: positive(amount(dto.usedLengthCm)),
  }
}

function traceOf(value: readonly unknown[] | null | undefined, total: number | null): RunSample[] {
  if (!Array.isArray(value)) return []
  const samples: RunSample[] = []
  for (const item of value as readonly unknown[]) {
    if (!Array.isArray(item)) continue
    const [seconds, placedCount, volume, length] = item as readonly unknown[]
    const at = amount(seconds)
    const placed = placedOf(placedCount, total)
    if (at === null || placed === null) continue
    const atMs = Math.round(at * 1000)
    if (atMs < (samples[samples.length - 1]?.atMs ?? 0)) continue
    samples.push({ atMs, placed, volumePercent: percent(volume), usedLengthCm: positive(amount(length)) })
  }
  return samples
}

const known = <T extends string>(list: readonly T[], value: string | null | undefined): T | null =>
  list.find((item) => item === value?.trim()) ?? null

/** DTO → tiến trình; `null` khi máy chủ không trả `progress` hoặc trả một `progress` không có gì đọc được. */
export function jobProgressOf(dto: JobProgressDto | null | undefined): JobProgress | null {
  if (dto === null || dto === undefined || typeof dto !== 'object') return null
  const totalPackages = count(dto.totalPackages)
  const layoutsPlanned = positive(count(dto.layoutsPlanned))
  const bestUsedLengthCm = positive(amount(dto.bestUsedLengthCm))
  const activity = known(JOB_ACTIVITIES, dto.activity)
  const search = searchOf(dto.search, totalPackages)
  const trace = traceOf(dto.trace, totalPackages)
  const layoutSeq = positive(count(dto.layoutSeq))
  const progress: JobProgress = {
    stage: known(JOB_STAGES, dto.stage),
    algorithm: known(PLAN_ALGORITHMS, dto.algorithm),
    layoutsTried: count(dto.layoutsTried),
    totalPackages,
    bestPlacedCount: placedOf(dto.bestPlacedCount, totalPackages),
    bestVolumePercent: percent(dto.bestVolumePercent),
    ...(layoutsPlanned !== null ? { layoutsPlanned } : {}),
    ...(bestUsedLengthCm !== null ? { bestUsedLengthCm } : {}),
    ...(activity !== null ? { activity } : {}),
    ...(search !== null ? { search } : {}),
    ...(trace.length > 0 ? { trace } : {}),
    ...(layoutSeq !== null ? { layoutSeq } : {}),
  }
  return Object.values(progress).every((value) => value === null) ? null : progress
}

/** `elapsedMs`: số mili giây không âm, không thì `null`. */
export function elapsedMsOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}
