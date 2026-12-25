import { describe, expect, it } from 'vitest'
import type { JobProgress } from './job-progress-dto'
import type { OptimizationJob } from './load-plans-backend-api'
import { watchRun, type RunWatch } from './useRunTrace'

const PROGRESS: JobProgress = { stage: 'BUILDING', algorithm: 'EP_DBLF', layoutsTried: 3, totalPackages: 150, bestPlacedCount: 120, bestVolumePercent: 60 }
const EMPTY: RunWatch = { jobId: 'job-1', sawImproving: false, samples: [] }

const job = (patch: Partial<OptimizationJob>, progress: Partial<JobProgress> | null = {}): OptimizationJob => ({
  jobId: 'job-1', status: 'RUNNING', finished: false, packedPlanCount: 0, pinnedCount: 0, computationMs: null, createdAt: null,
  runAlgorithm: 'EP_DBLF_GA', dataWarnings: [], elapsedMs: 2_000,
  progress: progress === null ? null : { ...PROGRESS, ...progress },
  ...patch,
})

describe('watchRun', () => {
  it('gom một mốc cho mỗi lần đọc có số mới', () => {
    const first = watchRun(EMPTY, 'job-1', job({ elapsedMs: 2_000 }))
    const second = watchRun(first, 'job-1', job({ elapsedMs: 4_000 }, { bestPlacedCount: 134, bestVolumePercent: 66 }))
    expect(second.samples.map(({ atMs, placed }) => [atMs, placed])).toEqual([[2_000, 120], [4_000, 134]])
  })

  it('lần đọc không có gì mới thì trả đúng object cũ, để màn không vẽ lại', () => {
    const first = watchRun(EMPTY, 'job-1', job({ elapsedMs: 2_000 }))
    expect(watchRun(first, 'job-1', job({ elapsedMs: 4_000 }))).toBe(first)
  })

  it('đường của máy chủ thay các mốc web tự gom', () => {
    const own = watchRun(EMPTY, 'job-1', job({ elapsedMs: 2_000 }))
    const trace = [{ atMs: 700, placed: 110, volumePercent: 55, usedLengthCm: 500 }, { atMs: 1_900, placed: 120, volumePercent: 60, usedLengthCm: 540 }]
    const served = watchRun(own, 'job-1', job({ elapsedMs: 3_000 }, { trace }))
    expect(served.samples).toBe(trace)
    expect(watchRun(served, 'job-1', job({ elapsedMs: 4_000 }, { trace }))).toBe(served)
  })

  it('nhớ đã có bước tìm cách tốt hơn, kể cả khi máy chủ đã sang bước sau', () => {
    const improving = watchRun(EMPTY, 'job-1', job({}, { stage: 'IMPROVING' }))
    expect(improving.sawImproving).toBe(true)
    expect(watchRun(improving, 'job-1', job({}, { stage: 'SELECTING' })).sawImproving).toBe(true)
  })

  it('sang lần chạy khác thì bắt đầu lại từ trống', () => {
    const first = watchRun(EMPTY, 'job-1', job({}, { stage: 'IMPROVING' }))
    expect(watchRun(first, 'job-2', null)).toEqual({ jobId: 'job-2', sawImproving: false, samples: [] })
  })

  it('còn chờ, không có tiến trình hay đã xong thì giữ nguyên điều đã nhớ', () => {
    const first = watchRun(EMPTY, 'job-1', job({}))
    expect(watchRun(first, 'job-1', null)).toBe(first)
    expect(watchRun(first, 'job-1', job({ status: 'QUEUED' }, null))).toBe(first)
    expect(watchRun(first, 'job-1', job({}, null))).toBe(first)
    expect(watchRun(first, 'job-1', job({ status: 'COMPLETED', finished: true }))).toBe(first)
  })

  it('máy chủ cũ không gửi giờ đã chạy thì không có mốc nào', () => {
    expect(watchRun(EMPTY, 'job-1', job({ elapsedMs: null })).samples).toEqual([])
  })
})
