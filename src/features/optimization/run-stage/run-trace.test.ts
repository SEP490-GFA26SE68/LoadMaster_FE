import { describe, expect, test } from 'vitest'
import { bestSample } from './run-best'
import { appendSample, axisEndMs, MAX_SAMPLES, stepPath, traceSeries, type RunSample } from './run-trace'

const sample = (atMs: number, placed: number | null, usedLengthCm: number | null = null): RunSample => ({ atMs, placed, volumePercent: null, usedLengthCm })

describe('appendSample: điểm của lần chạy web tự gom', () => {
  test('điểm trùng số với điểm liền trước không thêm gì', () => {
    const first = appendSample([], sample(1000, 90, 700))
    expect(appendSample(first, sample(2000, 90, 700))).toBe(first)
    expect(appendSample(first, sample(3000, 91, 700))).toHaveLength(2)
  })

  test('thời gian lùi hoặc chưa có số nào thì bỏ', () => {
    const first = appendSample([], sample(5000, 90))
    expect(appendSample(first, sample(4000, 95))).toBe(first)
    expect(appendSample(first, sample(6000, null))).toBe(first)
  })

  test('không quá 120 điểm; luôn giữ điểm đầu và điểm mới nhất', () => {
    let samples: readonly RunSample[] = []
    for (let index = 0; index < 400; index += 1) samples = appendSample(samples, sample(index * 100, index))
    expect(samples.length).toBeLessThanOrEqual(MAX_SAMPLES)
    expect(samples[0]!.atMs).toBe(0)
    expect(samples[samples.length - 1]!.placed).toBe(399)
  })
})

describe('traceSeries: đường kết quả chỉ kể một đại lượng', () => {
  test('dưới hai điểm khác nhau thì không có đường', () => {
    expect(traceSeries([], 150)).toBeNull()
    expect(traceSeries([sample(1000, 120, 700)], 150)).toBeNull()
  })

  test('chưa đủ kiện: số kiện xếp được', () => {
    const series = traceSeries([sample(600, 118, 712), sample(1400, 131, 716), sample(2100, 139, 718)], 150)
    expect(series).toEqual({ metric: 'placed', points: [{ atMs: 600, value: 118 }, { atMs: 1400, value: 131 }, { atMs: 2100, value: 139 }] })
  })

  test('đủ kiện và chiều dài đã đổi: chỉ các điểm từ lúc đủ kiện', () => {
    const series = traceSeries([sample(600, 118, 640), sample(7400, 150, 716), sample(10_100, 150, 694), sample(13_600, 150, 671)], 150)
    expect(series).toEqual({ metric: 'usedLength', points: [{ atMs: 7400, value: 716 }, { atMs: 10_100, value: 694 }, { atMs: 13_600, value: 671 }] })
  })

  test('vừa đủ kiện, mới có một chiều dài: còn kể số kiện', () => {
    expect(traceSeries([sample(600, 118, 640), sample(7400, 150, 716)], 150)?.metric).toBe('placed')
  })

  test('một kiện bỏ lại ở bước chọn vẫn là điểm của đường số kiện, không giấu', () => {
    const series = traceSeries([sample(600, 118), sample(7400, 146), sample(24_000, 145)], 150)
    expect(series?.points.map((point) => point.value)).toEqual([118, 146, 145])
  })
})

describe('hình của đường', () => {
  test('trục thời gian nới theo nấc, không co giãn theo từng lần đọc', () => {
    expect(axisEndMs(3_000)).toBe(10_000)
    expect(axisEndMs(10_000)).toBe(10_000)
    expect(axisEndMs(10_001)).toBe(20_000)
    expect(axisEndMs(3_600_001)).toBeGreaterThan(3_600_001)
  })

  test('bậc thang: ngang tới lúc có số mới rồi mới đổi mức, kéo tới lần đọc gần nhất', () => {
    const path = stepPath({ metric: 'placed', points: [{ atMs: 0, value: 100 }, { atMs: 5000, value: 150 }] }, { width: 100, height: 50, untilMs: 10_000 })
    // 100 kiện ở đáy, 150 ở đỉnh; giây thứ 5 là giữa trục 10 giây
    expect(path).toBe('M0 50H50V0H100')
  })

  test('chiều dài: ngắn hơn thì đi xuống', () => {
    const path = stepPath({ metric: 'usedLength', points: [{ atMs: 0, value: 720 }, { atMs: 5000, value: 620 }] }, { width: 100, height: 50, untilMs: 5000 })
    expect(path).toBe('M0 0H50V50')
  })
})

describe('bestSample: ba số của cùng một cách xếp', () => {
  const progress = { stage: 'IMPROVING' as const, algorithm: null, layoutsTried: 6, totalPackages: 150, bestPlacedCount: 150, bestVolumePercent: 81 }
  const search = { evaluations: 10, elapsedSec: 1, budgetSec: 8, placed: 149, volumePercent: 74, usedLengthCm: 700 }

  test('điểm cuối của trace trước hết', () => {
    const trace = [{ atMs: 600, placed: 118, volumePercent: 61, usedLengthCm: 712 }, { atMs: 900, placed: 131, volumePercent: 66, usedLengthCm: 716 }]
    expect(bestSample({ ...progress, search, trace })).toEqual({ placed: 131, volumePercent: 66, usedLengthCm: 716 })
  })

  test('không có trace: số của vòng tìm khi đang tìm', () => {
    expect(bestSample({ ...progress, search })).toEqual({ placed: 149, volumePercent: 74, usedLengthCm: 700 })
    expect(bestSample({ ...progress, stage: 'SELECTING', search, bestUsedLengthCm: 690 })).toEqual({ placed: 150, volumePercent: 81, usedLengthCm: 690 })
  })

  test('máy chủ cũ: hai trường cũ, không có chiều dài', () => {
    expect(bestSample(progress)).toEqual({ placed: 150, volumePercent: 81, usedLengthCm: null })
    expect(bestSample(null)).toEqual({ placed: null, volumePercent: null, usedLengthCm: null })
  })
})
