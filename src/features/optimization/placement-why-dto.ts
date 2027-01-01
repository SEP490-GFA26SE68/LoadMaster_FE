import { roundCm } from '@/domain/geometry'
import { finiteOf, type Decimal } from './decimal-dto'

/**
 * Lý do đặt và số đo của từng chỗ xếp mà dịch vụ tối ưu trả. DTO chỉ `load-plan-dto.ts` import. Màn dịch theo **mã**: mã lạ bị bỏ; máy
 * chủ không trả gì thì không có mục "Vì sao đặt ở đây". Hàm thuần.
 */

/** Trường lý do đặt và số đo của `PlacementDetailResponse`. */
export type PlacementWhyDto = {
  readonly reasonCodes?: readonly string[] | null
  readonly supportRatio?: Decimal | null
  readonly distanceToDoorCm?: Decimal | null
}

export const PLACEMENT_REASONS = ['PINNED', 'BOTTOM_HIGH_CAPACITY', 'HEAVY_LOW'] as const
export type PlacementReason = (typeof PLACEMENT_REASONS)[number]

/** Vì sao chỗ xếp nằm ở đây. Chỉ có khi máy chủ trả ít nhất một lý do hay một số đo. */
export type PlacementWhy = {
  readonly reasons: readonly PlacementReason[]
  /** Phần đáy được đỡ, 0..1 (1 khi nằm sàn). */
  readonly supportRatio?: number
  readonly distanceToDoorCm?: number
}

/** DTO → lý do đặt; `undefined` khi máy chủ không trả lý do hay số đo nào. */
export function placementWhyOf(dto: PlacementWhyDto): PlacementWhy | undefined {
  const codes = new Set((dto.reasonCodes ?? []).map((code) => code.trim()))
  const reasons = PLACEMENT_REASONS.filter((reason) => codes.has(reason))
  const [support, door] = [finiteOf(dto.supportRatio), finiteOf(dto.distanceToDoorCm)]
  const supportRatio = support !== null && support >= 0 && support <= 1 ? support : null
  const distanceToDoorCm = door !== null && door >= 0 ? roundCm(door) : null
  if (reasons.length === 0 && supportRatio === null && distanceToDoorCm === null) return undefined
  return {
    reasons,
    ...(supportRatio === null ? {} : { supportRatio }),
    ...(distanceToDoorCm === null ? {} : { distanceToDoorCm }),
  }
}
