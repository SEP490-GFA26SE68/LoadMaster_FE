import { isApiError, type ApiError } from '@/lib/api-client'

/**
 * Kiểm sức chở của chuyến trước khi chạy tối ưu (máy chủ): tổng hàng, phần "Bắt buộc xếp" và sàn của kiện không chồng được so với xe của
 * chuyến. Đọc ở `GET /api/trips/{tripId}/capacity-check`; cùng dạng là `errors` của lời từ chối 400 `MUST_LOAD_EXCEEDS_VEHICLE` của
 * `POST …/optimize-loading` (không tạo job, không trừ credit). Hàm thuần: đọc phòng thủ, số sai dạng là `null`, mã issue lạ bị bỏ.
 */

export const CAPACITY_REJECTION_CODE = 'MUST_LOAD_EXCEEDS_VEHICLE'

/** Mã issue app biết, theo mức của hợp đồng: chặn chạy, hay cảnh báo phương án một phần. */
export const CAPACITY_ISSUE_SEVERITY = {
  MUST_LOAD_VOLUME_EXCEEDS: 'BLOCKING',
  MUST_LOAD_WEIGHT_EXCEEDS: 'BLOCKING',
  MUST_LOAD_FLOOR_EXCEEDS: 'BLOCKING',
  CARGO_VOLUME_EXCEEDS: 'WARNING',
  CARGO_WEIGHT_EXCEEDS: 'WARNING',
  NON_STACKABLE_FLOOR_EXCEEDS: 'WARNING',
} as const

export type CapacityIssueCode = keyof typeof CAPACITY_ISSUE_SEVERITY
export type CapacitySeverity = (typeof CAPACITY_ISSUE_SEVERITY)[CapacityIssueCode]

export type CapacityCheck = {
  readonly vehicleName: string | null
  readonly vehicleVolumeM3: number | null
  readonly vehiclePayloadKg: number | null
  readonly floorAreaM2: number | null
  readonly cargoCount: number | null
  readonly cargoVolumeM3: number | null
  readonly cargoWeightKg: number | null
  readonly mustLoadCount: number | null
  readonly mustLoadVolumeM3: number | null
  readonly mustLoadWeightKg: number | null
  readonly nonStackableCount: number | null
  readonly nonStackableFootprintM2: number | null
  readonly mustLoadNonStackableFootprintM2: number | null
  /** Theo thứ tự máy chủ gửi, không trùng mã. */
  readonly issues: readonly CapacityIssueCode[]
}

/** Số không âm (BigDecimal có thể đến dưới dạng chuỗi); còn lại `null`. */
function amount(value: unknown): number | null {
  const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN
  return Number.isFinite(number) && number >= 0 ? number : null
}

const isIssueCode = (code: unknown): code is CapacityIssueCode => typeof code === 'string' && Object.hasOwn(CAPACITY_ISSUE_SEVERITY, code)

/** `null` khi thân không phải object. */
export function capacityCheckOf(body: unknown): CapacityCheck | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null
  const dto = body as Record<string, unknown>
  const name = typeof dto.vehicleName === 'string' && dto.vehicleName.trim() !== '' ? dto.vehicleName.trim().slice(0, 200) : null
  const codes = Array.isArray(dto.issues)
    ? dto.issues.map((issue) => (typeof issue === 'object' && issue !== null ? (issue as Record<string, unknown>).code : undefined)).filter(isIssueCode)
    : []
  return {
    vehicleName: name,
    vehicleVolumeM3: amount(dto.vehicleVolumeM3),
    vehiclePayloadKg: amount(dto.vehiclePayloadKg),
    floorAreaM2: amount(dto.floorAreaM2),
    cargoCount: amount(dto.cargoCount),
    cargoVolumeM3: amount(dto.cargoVolumeM3),
    cargoWeightKg: amount(dto.cargoWeightKg),
    mustLoadCount: amount(dto.mustLoadCount),
    mustLoadVolumeM3: amount(dto.mustLoadVolumeM3),
    mustLoadWeightKg: amount(dto.mustLoadWeightKg),
    nonStackableCount: amount(dto.nonStackableCount),
    nonStackableFootprintM2: amount(dto.nonStackableFootprintM2),
    mustLoadNonStackableFootprintM2: amount(dto.mustLoadNonStackableFootprintM2),
    issues: [...new Set(codes)],
  }
}

export const issuesOf = (check: CapacityCheck, severity: CapacitySeverity) =>
  check.issues.filter((code) => CAPACITY_ISSUE_SEVERITY[code] === severity)

export function isCapacityRejection(error: unknown): error is ApiError {
  return isApiError(error) && error.status === 400 && error.code === CAPACITY_REJECTION_CODE
}

/** Số của lời từ chối; `null` khi không phải lời từ chối này hay tham số không đọc được (nơi gọi nói câu chung). */
export function capacityRejectionOf(error: unknown): CapacityCheck | null {
  if (!isCapacityRejection(error)) return null
  const check = capacityCheckOf(error.params)
  return check !== null && issuesOf(check, 'BLOCKING').length > 0 ? check : null
}
