import type { PointCm } from '@/domain/metrics'

/** Hai tình huống xét kiện dễ đổ / dễ trượt: xe phanh gấp (hàng dồn về vách trước) và vào cua (hàng dồn sang hai bên). */
export const RESTRAINT_SITUATIONS = ['BRAKING', 'CORNERING'] as const
export type RestraintSituation = (typeof RESTRAINT_SITUATIONS)[number]

/** Một kiện không có gì giữ ở đúng phía nó bị dồn tới. */
export type LoosePackage = {
  packageInstanceId: string
  tipsWhen: readonly RestraintSituation[]
  slidesWhen: readonly RestraintSituation[]
}

/** Cảnh báo ổn định của cả phương án — hai số riêng, kèm giả định đã dùng để màn nói ra. */
export type PlanRestraint = {
  /** Số kiện có ít nhất một tình huống (dễ đổ hoặc dễ trượt). */
  looseCount: number
  tipCount: number
  slideCount: number
  packages: readonly LoosePackage[]
  brakingG: number
  corneringG: number
  friction: number
  maxGapCm: number
  /** Hệ số ma sát là giả định, chưa đo trên hàng thật. */
  frictionAssumed: boolean
}

/** Chỉ số của một điểm giao có hàng trên xe. */
export type PlanStopMetrics = {
  /** Thứ tự giao của điểm, từ 1. */
  stop: number
  packageCount: number
  weightKg: number
  volumeCm3: number
  /** Khoảng chiều dài lòng thùng mà hàng của điểm chiếm, đo từ vách trước. */
  startXCm: number
  endXCm: number
  /** Từ cửa sau tới mép xa nhất của hàng điểm này. */
  farthestFromDoorCm: number
  /** Mã kiện theo thứ tự dỡ; `null` khi nguồn không tính được thứ tự dỡ. */
  unloadOrder: readonly string[] | null
}

/**
 * Bảng chỉ số của một phương án (kho mẫu tính bằng `planMetricsOf`, máy chủ trả sẵn). Tỷ lệ là 0–1. `reference` là số tham khảo: trọng
 * tâm hàng và tải trục không dùng để chấm hay chặn phương án.
 */
export type PlanMetrics = {
  usedLengthCm: number
  usedLengthRatio: number
  volumeFill: number
  /** `null` khi xe không khai tải trọng. */
  weightFill: number | null
  packedCount: number
  totalCount: number
  /** Tổng đoạn chiều dài mà hàng của hai điểm giao liền nhau nằm lẫn nhau. */
  stopOverlapCm: number
  /** Tổng khối lượng × độ cao đáy kiện (kg·cm): càng nhỏ hàng nặng càng nằm thấp. */
  weightHeightKgCm: number
  minSupportRatio: number
  stops: readonly PlanStopMetrics[]
  /** `null` khi nguồn không xét ổn định. */
  restraint: PlanRestraint | null
  reference: PlanReference
}

export type PlanReference = {
  centerOfGravityCm: PointCm | null
  /** `null` khi xe chưa khai trục hợp lệ: chưa kiểm tải trục. */
  frontAxleKg: number | null
  rearAxleKg: number | null
}
