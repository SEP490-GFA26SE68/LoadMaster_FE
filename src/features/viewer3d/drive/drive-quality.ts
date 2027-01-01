import { isSlowSample, type QualityObservation } from '../quality-policy'
import type { PerformanceFlags, QualityTier } from '../usePerformanceFlags'

/**
 * Máy chậm lúc xe đang chạy thì nhường từng nấc: 1 hạ độ nét → 2 bỏ cảnh vật và khói → 3 thôi vẽ lại bóng. Hết nấc mới xin hạ bậc chất
 * lượng, và chỉ hạ khi xe đứng ở điểm giao: hạ bậc đổi vật liệu, dựng lại hình — làm giữa đường là một lần khựng. Không trả lại nấc nào
 * trước khi hết chuyến, để hình không nhấp nháy giữa hai mức.
 */
export type DriveRelief = 0 | 1 | 2 | 3
export type DriveQuality = { relief: DriveRelief; slow: number; wantsLowerTier: boolean }
/** `scenery`: phần cảnh bên đường được vẽ. */
export type DriveDress = { scenery: 0 | 0.5 | 1; smoke: boolean; shadows: boolean }

const SLOW_RUN = 2
const LAST_RELIEF: DriveRelief = 3

export const createDriveQuality = (): DriveQuality => ({ relief: 0, slow: 0, wantsLowerTier: false })

export function observeDrive(state: DriveQuality, sample: QualityObservation): DriveQuality {
  if (sample.idle || sample.settling || sample.frameTimeMs === null || !isSlowSample(sample)) return state.slow ? { ...state, slow: 0 } : state
  const slow = state.slow + 1
  if (slow < SLOW_RUN) return { ...state, slow }
  if (state.relief === LAST_RELIEF) return { ...state, slow: 0, wantsLowerTier: true }
  return { ...state, slow: 0, relief: (state.relief + 1) as DriveRelief }
}

/** Đã hạ bậc: bậc mới vốn ít đồ trang trí hơn, chỉ giữ lại phần độ nét đã nhường. */
export const settleTierDrop = (state: DriveQuality): DriveQuality => ({ ...state, relief: 1, slow: 0, wantsLowerTier: false })

/** Trần độ nét lúc xe chạy: cả khung vẽ lại liên tục, và hình đang chuyển động không cần nét như hình đứng yên. */
const DRIVE_CAPS: Record<QualityTier, { dpr: number; maxPixels: number }> = {
  high: { dpr: 1.5, maxPixels: 3_000_000 },
  balanced: { dpr: 1.25, maxPixels: 2_000_000 },
  low: { dpr: 0.5, maxPixels: 600_000 },
}
const RELIEVED_DPR = 0.7
const RELIEVED_PIXELS = 0.5

export function driveFlags(flags: PerformanceFlags, relief: DriveRelief): PerformanceFlags {
  const cap = DRIVE_CAPS[flags.tier]
  const eased = relief > 0 && flags.tier !== 'low'
  const max = Math.min(flags.dpr[1], cap.dpr) * (eased ? RELIEVED_DPR : 1)
  return {
    ...flags,
    dpr: [Math.min(flags.dpr[0], max), max],
    maxPixels: Math.min(flags.maxPixels, cap.maxPixels) * (eased ? RELIEVED_PIXELS : 1),
  }
}

const SCENERY: Record<QualityTier, DriveDress['scenery']> = { high: 1, balanced: 0.5, low: 0 }

export const driveDress = (tier: QualityTier, relief: DriveRelief): DriveDress => ({
  scenery: relief >= 2 ? 0 : SCENERY[tier],
  smoke: tier === 'high' && relief < 2,
  shadows: tier === 'high' && relief < 3,
})
