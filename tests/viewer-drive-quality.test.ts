import { describe, expect, test } from 'vitest'
import { createDriveQuality, driveDress, driveFlags, observeDrive, settleTierDrop } from '@/features/viewer3d/drive/drive-quality'
import { createQualityPolicy, observeQuality, stepDown, type QualityObservation } from '@/features/viewer3d/quality-policy'
import type { PerformanceFlags } from '@/features/viewer3d/usePerformanceFlags'

const slow: QualityObservation = { frameTimeMs: 40, p95Ms: 44, idle: false }
const fast: QualityObservation = { frameTimeMs: 7, p95Ms: 8, idle: false }
const run = (samples: QualityObservation[], from = createDriveQuality()) => samples.reduce(observeDrive, from)
const flags = (tier: PerformanceFlags['tier'], dpr: [number, number], maxPixels: number) => ({ tier, dpr, maxPixels, shadows: tier === 'high' }) as PerformanceFlags

describe('độ nét lúc xe chạy', () => {
  test('thấp hơn cảnh nghỉ, và không bao giờ cao hơn tier cho phép', () => {
    expect(driveFlags(flags('high', [1, 2], 4_000_000), 0)).toMatchObject({ dpr: [1, 1.5], maxPixels: 3_000_000 })
    expect(driveFlags(flags('balanced', [1, 1.5], 2_500_000), 0)).toMatchObject({ dpr: [1, 1.25], maxPixels: 2_000_000 })
    expect(driveFlags(flags('low', [0.5, 0.5], 600_000), 0)).toMatchObject({ dpr: [0.5, 0.5], maxPixels: 600_000 })
  })
  test('nấc nhường đầu tiên hạ độ nét ở tier cao và vừa', () => {
    for (const tier of ['high', 'balanced'] as const) {
      const full = driveFlags(flags(tier, [1, 2], 4_000_000), 0), relieved = driveFlags(flags(tier, [1, 2], 4_000_000), 1)
      expect(relieved.dpr[1]).toBeLessThan(full.dpr[1])
      expect(relieved.maxPixels).toBeLessThan(full.maxPixels)
    }
  })
})

describe('thứ tự nhường khi máy chậm', () => {
  test('hai mẫu chậm liền nhau mới nhường một nấc', () => {
    expect(run([slow]).relief).toBe(0)
    expect(run([slow, slow]).relief).toBe(1)
    expect(run([slow, fast, slow]).relief).toBe(0)
  })
  test('độ nét, rồi cảnh vật và khói, rồi bóng; hết nấc thì xin hạ bậc', () => {
    expect(driveDress('high', 0)).toEqual({ scenery: 1, smoke: true, shadows: true })
    expect(driveDress('high', 1)).toEqual({ scenery: 1, smoke: true, shadows: true })
    expect(driveDress('high', 2)).toEqual({ scenery: 0, smoke: false, shadows: true })
    expect(driveDress('high', 3)).toEqual({ scenery: 0, smoke: false, shadows: false })
    const spent = run(Array.from({ length: 6 }, () => slow))
    expect(spent).toMatchObject({ relief: 3, wantsLowerTier: false })
    expect(run([slow, slow], spent).wantsLowerTier).toBe(true)
  })
  test('máy êm trở lại thì không trả lại nấc đã nhường giữa chuyến', () => {
    expect(run([slow, slow, ...Array.from({ length: 30 }, () => fast)]).relief).toBe(1)
  })
  test('mẫu nghỉ và mẫu ngay sau khi vào chế độ không tính', () => {
    expect(run([{ ...slow, settling: true }, { ...slow, settling: true }, { ...slow, idle: true }, { ...slow, idle: true }]).relief).toBe(0)
  })
  test('hạ bậc xong thì tính lại từ nấc đầu, giữ độ nét đã nhường', () => {
    const waiting = run(Array.from({ length: 8 }, () => slow))
    expect(settleTierDrop(waiting)).toEqual({ relief: 1, slow: 0, wantsLowerTier: false })
  })
})

describe('đồ trang trí theo tier', () => {
  test('tier vừa nửa cảnh, không khói; tier thấp chỉ đường và vạch', () => {
    expect(driveDress('balanced', 0)).toEqual({ scenery: 0.5, smoke: false, shadows: false })
    expect(driveDress('low', 0)).toEqual({ scenery: 0, smoke: false, shadows: false })
  })
})

describe('hạ bậc theo lệnh lúc xe đứng ở điểm giao', () => {
  test('bậc vừa rời tính một lần hỏng: quãng nghỉ ngay sau đó không kéo máy chậm lên lại', () => {
    const lowered = stepDown(createQualityPolicy('high'), 1_000)
    expect(lowered).toMatchObject({ tier: 'balanced', lastChangeAt: 1_000, failedTrials: { high: 1 } })
    const again = stepDown({ ...lowered, tier: 'high' }, 2_000)
    const rested = [0, 5_000, 20_000].reduce((state, at) => observeQuality(state, { frameTimeMs: null, idle: true }, 30_000 + at), again)
    expect(rested.tier).toBe('balanced')
  })
  test('bậc thấp nhất đứng nguyên', () => {
    const state = createQualityPolicy('low')
    expect(stepDown(state, 1_000)).toBe(state)
  })
})
