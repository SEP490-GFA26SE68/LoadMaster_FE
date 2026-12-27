/** Vì sao một phương án của máy chủ thiếu kiện (`unfit`): dùng ở So sánh phương án và Planner. Câu ở nhánh `planMetrics.unfit` của từ điển. */

/** `CANNOT_FIT`: chắc chắn không chứa hết; `NOT_FOUND_IN_TIME`: chưa tìm ra cách xếp hết trong thời gian tính. */
export const UNFIT_KINDS = ['CANNOT_FIT', 'NOT_FOUND_IN_TIME'] as const
export type UnfitKind = (typeof UNFIT_KINDS)[number]

export const UNFIT_REASONS = ['TOTAL_WEIGHT_EXCEEDS_PAYLOAD', 'TOTAL_VOLUME_EXCEEDS_CARGO_SPACE', 'PACKAGE_EXCEEDS_CARGO_SPACE', 'PACKAGE_CANNOT_PASS_DOOR'] as const
export type UnfitReason = (typeof UNFIT_REASONS)[number]

export type PlanUnfit = {
  readonly kind: UnfitKind
  /** Lý do chắc chắn kèm mã số kiện của máy chủ; lý do chung của cả chuyến thì không có kiện nào. */
  readonly reasons: readonly { readonly code: UnfitReason; readonly packageIds: readonly string[] }[]
  readonly unplacedPackageIds: readonly string[]
}
