import type { TFunction } from '@/lib/i18n'

/**
 * Mã ràng buộc cứng do dịch vụ tối ưu ghi vào `unplaced.violatedConstraints`.
 * Key i18n `serverPlans.constraints.*` trùng tên mã. Luật ràng buộc vật lý mới (M4) thêm `STACK_PRESSURE_EXCEEDED`,
 * `FLOOR_LOAD_EXCEEDED`, `LIFO_BLOCKED`, `MUST_LOAD_UNPLACED`; mã cũ (`STACKING_WEIGHT_EXCEEDED`, `FRAGILITY_VIOLATION`,
 * `MULTI_DROP_LIFO_VIOLATION`) vẫn còn trong phương án đã lưu nên giữ câu.
 */
export const SOLVER_CONSTRAINT_CODES = [
  'AXLE_CONFIG_MISSING',
  'AXLE_CONFIG_INVALID',
  'AXLE_PACKAGE_DATA_MISSING',
  'AXLE_INVALID_WEIGHT',
  'AXLE_LOAD_EXCEEDED',
  'AXLE_LOAD_INVALID',
  'PACKAGE_CANNOT_PASS_DOOR',
  'ORIENTATION_NOT_ALLOWED',
  'NO_FEASIBLE_SPACE',
  'WEIGHT_LIMIT_EXCEEDED',
  'INVALID_VEHICLE_DATA',
  'INVALID_PACKAGE_DATA',
  'OPTIMIZATION_TIME_LIMIT_REACHED',
  'FRAGILITY_VIOLATION',
  'INSUFFICIENT_SUPPORT_AREA',
  'STABILITY_VIOLATION',
  'COG_PACKAGE_DATA_MISSING',
  'COG_CONFIG_INVALID',
  'COG_INVALID_WEIGHT',
  'CENTER_OF_GRAVITY_OUT_OF_RANGE',
  'NON_OVERLAP_VIOLATION',
  'INVALID_PAYLOAD_DATA',
  'PAYLOAD_EXCEEDED',
  'BOUNDARY_VIOLATION',
  'OBSTACLE_OVERLAP',
  'MULTI_DROP_LIFO_VIOLATION',
  'PINNED_PLACEMENT_UNSUPPORTED',
  'STACK_PRESSURE_EXCEEDED',
  'FLOOR_LOAD_EXCEEDED',
  'LIFO_BLOCKED',
  'MUST_LOAD_UNPLACED',
  'STACKING_WEIGHT_EXCEEDED',
  'NON_BEARING_SUPPORT',
  'INVALID_STACKING_DATA',
  'DOOR_CONFIG_MISSING',
  'DOOR_CONFIG_INVALID',
  'INVALID_PACKAGE_PARTITION',
  'INVALID_UNLOAD_DATA',
  'UNLOAD_SEARCH_LIMIT_REACHED',
  'UNLOAD_TIME_LIMIT_REACHED',
] as const

export type SolverConstraintCode = (typeof SOLVER_CONSTRAINT_CODES)[number]

const KNOWN = new Set<string>(SOLVER_CONSTRAINT_CODES)

export function isSolverConstraint(code: string): code is SolverConstraintCode {
  return KNOWN.has(code)
}

export function solverConstraintMessage(code: string, t: TFunction): string {
  const trimmed = code.trim()
  if (isSolverConstraint(trimmed)) return t(`serverPlans.constraints.${trimmed}`)
  return t('serverPlans.constraints.UNKNOWN', { code: trimmed })
}

/** Gộp mã ràng buộc của mọi kiện chưa xếp, giữ thứ tự gặp lần đầu. */
export function uniqueSolverConstraints(
  plans: readonly { unplaced?: readonly { violatedConstraints?: readonly string[] | null }[] | null }[],
): string[] {
  const seen = new Set<string>()
  const codes: string[] = []
  for (const plan of plans) {
    for (const item of plan.unplaced ?? []) {
      for (const raw of item.violatedConstraints ?? []) {
        const code = raw.trim()
        if (!code || seen.has(code)) continue
        seen.add(code)
        codes.push(code)
      }
    }
  }
  return codes
}

/** Lý do thô của máy chủ khi kiện chưa có `violatedConstraints`. */
const UNPLACED_REASON_AS_CODE: Record<string, string> = {
  OVER_WEIGHT: 'WEIGHT_LIMIT_EXCEEDED',
  OVER_PAYLOAD: 'WEIGHT_LIMIT_EXCEEDED',
  NO_SPACE: 'NO_FEASIBLE_SPACE',
  NO_FEASIBLE_SPACE: 'NO_FEASIBLE_SPACE',
  CONSTRAINT_VIOLATED: 'NO_FEASIBLE_SPACE',
}

export type UnplacedConstraintCount = { readonly code: string; readonly count: number }

/**
 * Đếm kiện chưa xếp theo mã ràng buộc, nhiều mã nhất trước. Một kiện có nhiều mã được đếm ở từng mã.
 * Không có mã thì gom theo `reason` (đã đổi sang mã solver khi biết).
 */
export function unplacedConstraintCounts(
  unplaced: readonly { reason?: string | null; violatedConstraints?: readonly string[] | null }[],
): UnplacedConstraintCount[] {
  const counts = new Map<string, number>()
  for (const item of unplaced) {
    const codes = [
      ...new Set((item.violatedConstraints ?? []).map((raw) => raw.trim()).filter(Boolean)),
    ]
    const keys = codes.length > 0
      ? codes
      : [UNPLACED_REASON_AS_CODE[item.reason?.trim() ?? ''] ?? (item.reason?.trim() || 'UNKNOWN')]
    for (const key of keys) {
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .map(([code, count]) => ({ code, count }))
}
