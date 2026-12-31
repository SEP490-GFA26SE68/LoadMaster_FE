/**
 * Cảnh báo dữ liệu đầu vào của tối ưu máy chủ — trước khi chạy (`dataWarnings` của `GET /api/trips/{tripId}/capacity-check`) và của một
 * lần chạy (`dataWarnings` của `GET /api/trips/optimization-jobs/{jobId}`): kiện chưa gắn loại kiện (bị cấm xoay). Không chặn lần chạy. Chỉ giữ mã màn có câu — mã lạ bị bỏ, không bao giờ
 * hiện mã thô. `packageIds` là mã số kiện của máy chủ.
 */

export const DATA_WARNING_CODES = ['PACKAGE_TYPE_MISSING'] as const
export type DataWarningCode = (typeof DATA_WARNING_CODES)[number]

export type DataWarningDto = {
  readonly code?: string | null
  readonly packageIds?: readonly (string | number)[] | null
}

export type DataWarning = {
  readonly code: DataWarningCode
  /** Mã số kiện, không trùng, theo thứ tự máy chủ trả. */
  readonly packageIds: readonly string[]
}

function isDataWarningCode(code: string): code is DataWarningCode {
  return (DATA_WARNING_CODES as readonly string[]).includes(code)
}

/** DTO → cảnh báo: bỏ mã lạ và cảnh báo không có kiện nào; hai mục cùng mã thì gộp. Thứ tự theo `DATA_WARNING_CODES`. */
export function dataWarningsOf(dtos: readonly DataWarningDto[] | null | undefined): readonly DataWarning[] {
  const byCode = new Map<DataWarningCode, Set<string>>()
  for (const dto of dtos ?? []) {
    const code = dto.code?.trim() ?? ''
    if (!isDataWarningCode(code)) continue
    const ids = byCode.get(code) ?? new Set<string>()
    for (const id of dto.packageIds ?? []) {
      const text = String(id).trim()
      if (text !== '') ids.add(text)
    }
    byCode.set(code, ids)
  }
  return DATA_WARNING_CODES.flatMap((code) => {
    const ids = byCode.get(code)
    return ids && ids.size > 0 ? [{ code, packageIds: [...ids] }] : []
  })
}

/** Đọc phòng thủ cho thân chưa rõ dạng: không phải mảng, hay mục sai dạng, thì bỏ. */
export function readDataWarnings(value: unknown): readonly DataWarning[] {
  if (!Array.isArray(value)) return []
  return dataWarningsOf(value.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) return []
    const { code, packageIds } = item as Record<string, unknown>
    if (typeof code !== 'string' || !Array.isArray(packageIds)) return []
    return [{ code, packageIds: packageIds.filter((id): id is string | number => typeof id === 'string' || typeof id === 'number') }]
  }))
}

/** Phần của `warnings` mà màn chưa nói: cảnh báo cùng mã, không thêm kiện nào so với `shown`, thì bỏ. */
export function unseenWarnings(warnings: readonly DataWarning[], shown: readonly DataWarning[]): readonly DataWarning[] {
  return warnings.filter((warning) => {
    const seen = new Set(shown.find((item) => item.code === warning.code)?.packageIds)
    return warning.packageIds.some((id) => !seen.has(id))
  })
}

type PackageRef = { readonly packageId: string; readonly code: string }
/** Phần của `LoadPlan` mà bảng mã cần (khai cấu trúc để file này không import ngược `load-plan-dto`). */
type PlanPackages = { readonly placements: readonly PackageRef[]; readonly unplaced: readonly PackageRef[] }

/**
 * Mã số kiện → mã in trên nhãn, lấy từ chỗ xếp và kiện chưa xếp của các phương án. Chỉ giữ mã khác mã số: mã số là mã nội bộ, không phải
 * thứ người dùng tìm được ở Kho kiện.
 */
export function packageCodeIndex(plans: readonly PlanPackages[]): ReadonlyMap<string, string> {
  const index = new Map<string, string>()
  for (const plan of plans) {
    for (const item of [...plan.placements, ...plan.unplaced]) {
      if (item.code !== item.packageId && !index.has(item.packageId)) index.set(item.packageId, item.code)
    }
  }
  return index
}
