import { describe, expect, test } from 'vitest'
import { createFormatter } from '@/lib/format'
import { createTranslator } from '@/lib/i18n'
import { computationTime } from './computation-time'
import { countFrame } from '@/lib/count-up'
import { elapsedMsOf, jobProgressOf } from './job-progress-dto'
import { anchorClock, clockElapsed, formatClock, timeShare } from './run-clock'
import { serverRunSteps } from './server-run-steps'

describe('jobProgressOf', () => {
  test('đọc đủ các trường đã biết', () => {
    expect(jobProgressOf({
      stage: 'IMPROVING', algorithm: 'GA', layoutsTried: 42, totalPackages: 120, bestPlacedCount: 118, bestVolumePercent: '81.5', updatedAt: 'x',
    })).toStrictEqual({ stage: 'IMPROVING', algorithm: 'GA', layoutsTried: 42, totalPackages: 120, bestPlacedCount: 118, bestVolumePercent: 81.5 })
  })

  test('bỏ từng giá trị lạ, không đoán', () => {
    expect(jobProgressOf({
      stage: 'WARMING_UP', algorithm: 'QUANTUM', layoutsTried: -1, totalPackages: null, bestPlacedCount: 1.5, bestVolumePercent: 120,
    })).toBeNull()
    expect(jobProgressOf({ stage: 'WARMING_UP', layoutsTried: 3, totalPackages: 10, bestPlacedCount: 11 })).toStrictEqual({
      stage: null, algorithm: null, layoutsTried: 3, totalPackages: 10, bestPlacedCount: null, bestVolumePercent: null,
    })
  })

  test('máy chủ cũ không gửi progress, hoặc gửi null', () => {
    expect(jobProgressOf(undefined)).toBeNull()
    expect(jobProgressOf(null)).toBeNull()
    expect(elapsedMsOf(undefined)).toBeNull()
    expect(elapsedMsOf(-5)).toBeNull()
    expect(elapsedMsOf(1500)).toBe(1500)
  })
})

describe('serverRunSteps', () => {
  const states = (views: ReturnType<typeof serverRunSteps>) => views.map(({ step, state }) => `${step}:${state}`)

  test('chờ hàng đợi: chỉ hai bước, không bước nào máy chủ chưa chứng minh', () => {
    expect(states(serverRunSteps({ status: 'PENDING', stage: null, sawImproving: false }))).toEqual(['queue:current', 'compute:pending'])
  })

  test('đang chạy mà không có progress (máy chủ cũ): đang tính', () => {
    expect(states(serverRunSteps({ status: 'RUNNING', stage: null, sawImproving: false }))).toEqual(['queue:done', 'compute:current'])
  })

  test('bước cải thiện chỉ có khi máy chủ báo', () => {
    expect(states(serverRunSteps({ status: 'RUNNING', stage: 'BUILDING', sawImproving: false })))
      .toEqual(['queue:done', 'build:current', 'select:pending', 'save:pending'])
    expect(states(serverRunSteps({ status: 'RUNNING', stage: 'IMPROVING', sawImproving: false })))
      .toEqual(['queue:done', 'build:done', 'improve:current', 'select:pending', 'save:pending'])
    expect(states(serverRunSteps({ status: 'RUNNING', stage: 'SAVING', sawImproving: true })))
      .toEqual(['queue:done', 'build:done', 'improve:done', 'select:done', 'save:current'])
  })

  test('job đã xong thì mọi bước đã xong; hỏng thì không có bước nào', () => {
    for (const status of ['COMPLETED', 'PARTIAL', 'SUCCESS'] as const) {
      expect(states(serverRunSteps({ status, stage: 'SAVING', sawImproving: true }))).toEqual(['queue:done', 'build:done', 'improve:done', 'select:done', 'save:done'])
    }
    expect(states(serverRunSteps({ status: 'COMPLETED', stage: null, sawImproving: false }))).toEqual(['queue:done', 'compute:done'])
    expect(serverRunSteps({ status: 'FAILED', stage: null, sawImproving: false })).toEqual([])
  })
})

describe('đồng hồ của lần chạy', () => {
  test('neo theo elapsedMs của máy chủ, chạy tiếp ở trình duyệt, không lùi', () => {
    const first = anchorClock(null, 4000, 1000)
    expect(clockElapsed(first, 3000)).toBe(6000)
    const later = anchorClock(first, 5000, 3000)
    expect(later.baseMs).toBe(6000)
    expect(anchorClock(later, 9000, 3500).baseMs).toBe(9000)
  })

  test('không có elapsedMs thì đếm từ lúc hộp thoại thấy job chạy', () => {
    const start = anchorClock(null, null, 2000)
    expect(clockElapsed(start, 2000)).toBe(0)
    expect(anchorClock(start, null, 9000)).toBe(start)
    expect(clockElapsed(start, 7400)).toBe(5400)
  })

  test('mm:ss và thanh so với giới hạn thời gian', () => {
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(65_900)).toBe('01:05')
    expect(timeShare(30_000, 60)).toStrictEqual({ fraction: 0.5, over: false })
    expect(timeShare(90_000, 60)).toStrictEqual({ fraction: 1, over: true })
    expect(timeShare(1000, null)).toBeNull()
    expect(timeShare(1000, 0)).toBeNull()
  })
})

describe('countFrame', () => {
  test('đếm lên tới đúng số, không vượt', () => {
    expect(countFrame(0, 118, 0)).toBe(0)
    const mid = countFrame(0, 118, 0.5)
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(118)
    expect(Number.isInteger(mid)).toBe(true)
    expect(countFrame(0, 118, 0.999)).toBeLessThanOrEqual(118)
    expect(countFrame(0, 118, 1)).toBe(118)
  })

  test('số lẻ một chữ số theo bước 0,1', () => {
    const value = countFrame(60, 81.5, 0.4, 0.1)
    expect(value).toBeGreaterThan(60)
    expect(value).toBeLessThan(81.5)
    expect(Math.abs(value * 10 - Math.round(value * 10))).toBeLessThan(1e-6)
    expect(countFrame(60, 81.5, 1, 0.1)).toBe(81.5)
  })
})

describe('computationTime', () => {
  const vi = { t: createTranslator('vi'), format: createFormatter('vi-VN') }
  const en = { t: createTranslator('en'), format: createFormatter('en-US') }

  test('từ 1.000 ms viết bằng giây, dưới đó bằng ms', () => {
    expect(computationTime(60_000, vi.t, vi.format)).toBe('60,0 giây')
    expect(computationTime(60_000, en.t, en.format)).toBe('60.0 s')
    expect(computationTime(1000, vi.t, vi.format)).toBe('1,0 giây')
    expect(computationTime(999, vi.t, vi.format)).toBe('999 ms')
    expect(computationTime(12, en.t, en.format)).toBe('12 ms')
  })
})

describe('jobProgressOf: trường của máy chủ mới', () => {
  const base = { stage: 'IMPROVING', algorithm: 'GA', layoutsTried: 6, totalPackages: 150, bestPlacedCount: 90, bestVolumePercent: 56.1 }

  test('đọc đủ, đổi trace sang mili giây', () => {
    expect(jobProgressOf({
      ...base, layoutsPlanned: 6, bestUsedLengthCm: 498.5, layoutSeq: 2,
      search: { evaluations: 5120, elapsedSec: 3.2, budgetSec: 8, placed: 90, volumePercent: 56.1, usedLengthCm: 498.5 },
      trace: [[1.2, 85, 53.8, 530], [4.1, 90, 56.1, 498.5]],
    })).toStrictEqual({
      ...base, layoutsPlanned: 6, bestUsedLengthCm: 498.5, layoutSeq: 2,
      search: { evaluations: 5120, elapsedSec: 3.2, budgetSec: 8, placed: 90, volumePercent: 56.1, usedLengthCm: 498.5 },
      trace: [{ atMs: 1200, placed: 85, volumePercent: 53.8, usedLengthCm: 530 }, { atMs: 4100, placed: 90, volumePercent: 56.1, usedLengthCm: 498.5 }],
    })
  })

  test('phản hồi cũ không có trường nào trong số đó: khoá vắng hẳn', () => {
    expect(Object.keys(jobProgressOf(base)!)).toEqual(['stage', 'algorithm', 'layoutsTried', 'totalPackages', 'bestPlacedCount', 'bestVolumePercent'])
  })

  test('bỏ từng phần hỏng: ngân sách 0 giây, điểm lùi giờ, số kiện vượt tổng, việc lạ', () => {
    const progress = jobProgressOf({
      ...base, layoutsPlanned: 0, bestUsedLengthCm: -4, layoutSeq: 1.5, activity: 'MOON',
      search: { evaluations: 10, elapsedSec: 1, budgetSec: 0 },
      trace: [[2, 85, 53.8, 530], [1, 86, 54, 520], [3, 999, 54, 510], 'x', [4, 90, 56, null]],
    })
    expect(progress).toStrictEqual({ ...base, trace: [{ atMs: 2000, placed: 85, volumePercent: 53.8, usedLengthCm: 530 }, { atMs: 4000, placed: 90, volumePercent: 56, usedLengthCm: null }] })
  })

  test('đang thử thêm xe nhỏ hơn; vòng tìm chưa có cách nào', () => {
    const progress = jobProgressOf({ ...base, activity: 'SMALLER_VEHICLE', search: { evaluations: 0, elapsedSec: 0, budgetSec: 8 } })
    expect(progress?.activity).toBe('SMALLER_VEHICLE')
    expect(progress?.search).toStrictEqual({ evaluations: 0, elapsedSec: 0, budgetSec: 8, placed: null, volumePercent: null, usedLengthCm: null })
  })
})

describe('serverRunSteps: hạng Cơ bản và xe nhỏ hơn', () => {
  const names = (options: Partial<Parameters<typeof serverRunSteps>[0]>) =>
    serverRunSteps({ status: 'RUNNING', stage: 'BUILDING', sawImproving: false, ...options }).map((step) => `${step.step}:${step.state}`)

  test('hạng Cơ bản chọn một phương án', () => {
    expect(names({ basic: true })).toEqual(['queue:done', 'build:current', 'selectSingle:pending', 'save:pending'])
    expect(names({ basic: true, stage: 'SELECTING' })).toEqual(['queue:done', 'build:done', 'selectSingle:current', 'save:pending'])
  })

  test('đã chọn xong, đang thử xe nhỏ hơn: thêm một bước giữa chọn và lưu', () => {
    expect(names({ stage: 'SELECTING', sawImproving: true, activity: 'SMALLER_VEHICLE' }))
      .toEqual(['queue:done', 'build:done', 'improve:done', 'select:done', 'smallerVehicle:current', 'save:pending'])
  })
})
