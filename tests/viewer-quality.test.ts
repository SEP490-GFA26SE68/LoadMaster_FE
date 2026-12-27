import { expect, test } from 'vitest'
import {
  createQualityPolicy, observeQuality, QUALITY_COOLDOWN_MS, QUALITY_MAX_FAILED_TRIALS, QUALITY_REST_RETRY_MS, type QualityPolicy,
} from '@/features/viewer3d/quality-policy'
import type { QualityTier } from '@/features/viewer3d/usePerformanceFlags'
import { motionDprOf, nextDprPhase, REST_DPR_MAX, restDprOf, targetDprOf } from '@/features/viewer3d/scene/rest-dpr'

const IDLE = { frameTimeMs: null, idle: true } as const
const slow = (q: QualityPolicy, from: number, count = 3) => {
  for (let i = 0; i < count; i++) q = observeQuality(q, { frameTimeMs: 40, idle: false }, from + i * 500)
  return q
}
/** Nhịp nghỉ mỗi 500 ms từ `from` tới `to` (gồm cả hai đầu). */
const rest = (q: QualityPolicy, from: number, to: number) => {
  for (let t = from; t <= to; t += 500) q = observeQuality(q, IDLE, t)
  return q
}

test('a long rest after the cooldown retries one tier up', () => {
  let q = slow(createQualityPolicy('balanced'), 0)
  expect(q.tier).toBe('low')
  const changedAt = q.lastChangeAt
  // Nghỉ đủ lâu nhưng chưa qua cooldown: chưa thử
  q = rest(q, changedAt + 500, changedAt + QUALITY_COOLDOWN_MS - 500)
  expect(q.tier).toBe('low')
  q = observeQuality(q, IDLE, changedAt + QUALITY_COOLDOWN_MS)
  expect(q).toMatchObject({ tier: 'balanced', trial: { tier: 'balanced' } })
})

test('the rest must be continuous: a moving sample restarts the rest clock', () => {
  let q = slow(createQualityPolicy('balanced'), 0)
  const base = q.lastChangeAt + QUALITY_COOLDOWN_MS
  q = rest(q, base, base + QUALITY_REST_RETRY_MS - 1000)
  q = observeQuality(q, { frameTimeMs: 20, idle: false }, base + QUALITY_REST_RETRY_MS - 500)
  q = observeQuality(q, IDLE, base + QUALITY_REST_RETRY_MS)
  expect(q.tier, 'rest restarted, not 4 s yet').toBe('low')
  q = rest(q, base + QUALITY_REST_RETRY_MS + 500, base + 2 * QUALITY_REST_RETRY_MS)
  expect(q.tier).toBe('balanced')
})

test('a failed retry drops back at once and each tier gives up after two failed retries', () => {
  let q = slow(createQualityPolicy('balanced'), 0)
  let t = q.lastChangeAt
  for (let attempt = 1; attempt <= QUALITY_MAX_FAILED_TRIALS; attempt++) {
    t += QUALITY_COOLDOWN_MS
    q = rest(q, t - QUALITY_REST_RETRY_MS, t)
    expect(q.tier, `retry ${attempt}`).toBe('balanced')
    // Ba mẫu chậm ngay sau lần thử: hạ lại không chờ cooldown
    q = slow(q, t + 3000)
    expect(q.tier).toBe('low')
    expect(q.failedTrials.balanced).toBe(attempt)
    t = q.lastChangeAt
  }
  q = rest(q, t + 500, t + 10 * QUALITY_COOLDOWN_MS)
  expect(q.tier, 'no more retries on a slow machine').toBe('low')
})

test('a retry that survives is confirmed; a later slow run is a normal downgrade', () => {
  let q = slow(createQualityPolicy('balanced'), 0)
  const t = q.lastChangeAt + QUALITY_COOLDOWN_MS
  q = rest(q, t - QUALITY_REST_RETRY_MS, t)
  for (let i = 0; i < 8; i++) q = observeQuality(q, { frameTimeMs: 20, idle: false }, t + 3000 + i * 500)
  expect(q).toMatchObject({ tier: 'balanced', trial: null })
  q = slow(q, t + 3 * QUALITY_COOLDOWN_MS)
  expect(q.tier).toBe('low')
  expect(q.failedTrials.balanced ?? 0).toBe(0)
})

test('the retry climbs one tier at a time: the next one waits until motion has confirmed the last', () => {
  let q = slow(createQualityPolicy('balanced'), 0)
  // Nghỉ rất lâu vẫn chỉ lên một bậc: bậc vừa thử chưa có mẫu chuyển động nào chứng minh
  q = rest(q, q.lastChangeAt + 500, q.lastChangeAt + 3 * QUALITY_COOLDOWN_MS)
  expect(q).toMatchObject({ tier: 'balanced', trial: { tier: 'balanced' } })
  // Chuyển động không chậm đủ lâu thì bậc đó đứng được; quãng nghỉ dài kế tiếp mới thử bậc trên, rồi dừng ở high
  let at = q.lastChangeAt + 3 * QUALITY_COOLDOWN_MS + 500
  for (let i = 0; i < 8; i++, at += 500) q = observeQuality(q, { frameTimeMs: 22, idle: false }, at)
  expect(q).toMatchObject({ tier: 'balanced', trial: null })
  q = rest(q, at, at + QUALITY_COOLDOWN_MS)
  expect(q).toMatchObject({ tier: 'high', trial: { tier: 'high' } })
  q = rest(q, q.lastChangeAt + 500, q.lastChangeAt + 3 * QUALITY_COOLDOWN_MS)
  expect(q.tier).toBe('high')
})

test('rest DPR sharpens only the low tier, capped by the device and REST_DPR_MAX', () => {
  expect(motionDprOf([0.5, 0.5], 2)).toBe(0.5)
  expect(restDprOf([0.5, 0.5], 2)).toBe(REST_DPR_MAX)
  expect(restDprOf([0.5, 0.5], 1)).toBe(1)
  expect(restDprOf([0.5, 0.5], 0.75)).toBe(0.75)
  // Balanced / high đã vẽ ít nhất bằng mức nghỉ: không đổi
  expect(restDprOf([1, 1.5], 2)).toBe(motionDprOf([1, 1.5], 2))
  expect(restDprOf([1, 2], 2)).toBe(2)
  expect(restDprOf([1, 2], 1)).toBe(1)
})

test('only a continuous frame sequence leaves the sharp resting state', () => {
  expect(nextDprPhase('moving', { kind: 'idle' })).toBe('resting')
  // Khung nét vừa đổi DPR không xin khung kế: vẫn nghỉ, không vòng lặp
  expect(nextDprPhase('resting', { kind: 'frame', requestsNext: false })).toBe('resting')
  expect(nextDprPhase('resting', { kind: 'frame', requestsNext: true })).toBe('moving')
  expect(nextDprPhase('moving', { kind: 'frame', requestsNext: false })).toBe('moving')
})

test('the pixel cap holds in motion and at rest, and a rest frame may use up to 2.5 million pixels', () => {
  const small = { width: 1366, height: 768 }
  expect(targetDprOf('resting', [0.5, 0.5], 2, { ...small, maxPixels: 600_000 })).toBe(1.5)
  expect(targetDprOf('moving', [0.5, 0.5], 2, { ...small, maxPixels: 600_000 })).toBe(0.5)
  // Màn 4K vẽ bằng bộ xử lý: khung nét lúc nghỉ dừng ở 2,5 triệu điểm, không phải 8,3 triệu
  const uhd = { width: 3840, height: 2160 }
  expect(targetDprOf('resting', [0.5, 0.5], 1, { ...uhd, maxPixels: 600_000 })).toBeCloseTo(0.549, 3)
  // Balanced / high: nghỉ và chuyển động cùng một mức, bộ đệm không bị dựng lại mỗi lần cảnh dừng
  for (const [range, maxPixels] of [[[1, 1.5], 2_500_000], [[1, 2], 4_000_000]] as const) {
    expect(targetDprOf('moving', range, 2, { ...uhd, maxPixels })).toBeLessThan(1)
    expect(targetDprOf('resting', range, 2, { ...uhd, maxPixels })).toBe(targetDprOf('moving', range, 2, { ...uhd, maxPixels }))
  }
})

/**
 * Chuyển động liên tục (phát lại, xoay lâu) trên một máy có thời gian khung cố định theo tier: mẫu mỗi 500 ms, 2 s đầu sau mỗi lần đổi
 * tier là mẫu `settling` như `PerfProbe` (`SETTLE_MS`). Trả thời gian đứng ở từng tier và số lần đổi tier.
 */
function simulateMotion(start: QualityTier, frameMs: Record<QualityTier, number>, durationMs: number) {
  let q = createQualityPolicy(start)
  let settleUntil = 2000
  const timeAt: Record<QualityTier, number> = { high: 0, balanced: 0, low: 0 }
  let switches = 0
  for (let t = 500; t <= durationMs; t += 500) {
    timeAt[q.tier] += 500
    const before = q.tier
    q = observeQuality(q, { frameTimeMs: frameMs[q.tier], idle: false, settling: t < settleUntil }, t)
    if (q.tier !== before) { switches += 1; settleUntil = t + 2000 }
  }
  return { q, timeAt, switches }
}

test('on a 60 Hz screen, a machine holding 60 fps at balanced but 30 fps at high does not swing back to high every cooldown', () => {
  // vsync 60 Hz: khung 16,7 ms ở balanced (nhanh), rơi xuống 33,3 ms ở high (chậm)
  const { q, timeAt, switches } = simulateMotion('high', { high: 1000 / 30, balanced: 1000 / 60, low: 1000 / 60 }, 180_000)
  expect(q.tier).toBe('balanced')
  // Mỗi lần thử lại high hỏng ngay sau quãng ổn định + SLOW_RUN mẫu chậm, tối đa QUALITY_MAX_FAILED_TRIALS lần
  expect(q.failedTrials.high).toBe(QUALITY_MAX_FAILED_TRIALS)
  expect(switches).toBe(1 + 2 * QUALITY_MAX_FAILED_TRIALS)
  expect(timeAt.high, 'seconds spent at 30 fps').toBeLessThanOrEqual(3500 + QUALITY_MAX_FAILED_TRIALS * 4000)
})

test('a climb during motion that holds up is confirmed like a rest retry', () => {
  // Máy vừa được cắm sạc: balanced và high đều nhanh — lên high, đứng được, không tính là thử hỏng
  const { q, switches } = simulateMotion('balanced', { high: 12, balanced: 8, low: 8 }, 60_000)
  expect(q).toMatchObject({ tier: 'high', trial: null })
  expect(switches).toBe(1)
  expect(q.failedTrials.high ?? 0).toBe(0)
})

/** Ba mẫu liên tiếp giống nhau từ 0 giây, bậc high. */
const three = (sample: { frameTimeMs: number; p95Ms: number | null; longFrames: number }) => {
  let q = createQualityPolicy('high')
  for (let i = 0; i < 3; i++) q = observeQuality(q, { ...sample, idle: false }, i * 500)
  return q
}

test('a sample is slow by its p95, not by a mean that hides the slow frames', () => {
  // Trung bình 20 ms nhưng cứ 20 khung lại có hơn một khung trên 28 ms: người xem thấy giật
  expect(three({ frameTimeMs: 20, p95Ms: 33.3, longFrames: 0 }).tier).toBe('balanced')
  // Một khung khựng 150 ms giữa một mẫu êm kéo trung bình lên nhưng không làm mẫu thành chậm
  expect(three({ frameTimeMs: 29, p95Ms: 17, longFrames: 1 }).tier).toBe('high')
  // Mẫu quá ngắn để có p95 thì vẫn xét trung bình
  expect(three({ frameTimeMs: 40, p95Ms: null, longFrames: 0 }).tier).toBe('balanced')
})

test('three frames over 50 ms make a sample slow even when 95% of a 144 Hz sample is smooth', () => {
  expect(three({ frameTimeMs: 9, p95Ms: 7, longFrames: 3 }).tier).toBe('balanced')
  expect(three({ frameTimeMs: 9, p95Ms: 7, longFrames: 2 }).tier).toBe('high')
})

test('a janky sample is never a fast one: it does not count towards climbing', () => {
  let q = createQualityPolicy('balanced')
  for (let i = 0; i < 20; i++) q = observeQuality(q, { frameTimeMs: 9, p95Ms: 7, longFrames: i % 4 === 3 ? 3 : 0, idle: false }, i * 500)
  expect(q).toMatchObject({ tier: 'balanced', fast: 0 })
})

test('thresholds are absolute frame times: 60, 144 and 165 Hz screens holding their refresh rate keep high', () => {
  for (const hz of [60, 144, 165]) {
    const refresh = simulateMotion('high', { high: 1000 / hz, balanced: 1000 / hz, low: 1000 / hz }, 60_000)
    expect(refresh.q.tier, `${hz} Hz`).toBe('high')
    expect(refresh.switches, `${hz} Hz`).toBe(0)
    // Nửa tần số quét (72 / 82 fps ở 144 / 165 Hz) vẫn là nhanh; chỉ dưới ~36 fps mới là chậm
    if (hz === 60) continue // 30 fps ở 60 Hz là chậm thật
    const half = simulateMotion('high', { high: 2000 / hz, balanced: 2000 / hz, low: 2000 / hz }, 60_000)
    expect(half.q.tier, `${hz} Hz at half rate`).toBe('high')
  }
})
