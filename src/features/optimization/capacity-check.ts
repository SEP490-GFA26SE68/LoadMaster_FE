import { isApiError, type ApiError } from '@/lib/api-client'
import { readDataWarnings, type DataWarning } from './data-warnings'

/**
 * Kiểm sức chở của chuyến trước khi chạy tối ưu (máy chủ): tổng hàng và sàn của kiện không chồng được so với xe của chuyến. Đọc ở
 * `GET /api/trips/{tripId}/capacity-check`. Không issue nào chặn chạy: xe không chứa hết hàng thì vẫn có phương án, chỉ không duyệt được.
 * Cùng lần đọc máy chủ trả cảnh báo dữ liệu thiếu (`dataWarnings`), để màn nói trước khi trừ credit; máy chủ cũ không có trường này thì rỗng.
 * Hàm thuần: đọc phòng thủ, số sai dạng là `null`, mã issue lạ bị bỏ.
 */

/** Máy chủ còn chạy luật cũ từ chối trước khi tạo job (400, không trừ credit); `errors` cùng dạng kiểm sức chở. */
export const CAPACITY_REJECTION_CODE = 'MUST_LOAD_EXCEEDS_VEHICLE'

/** Mã issue app biết; phần "bắt buộc xếp" máy chủ còn gửi kèm bị bỏ vì tổng hàng đã gồm nó. */
export const CAPACITY_ISSUE_CODES = ['CARGO_VOLUME_EXCEEDS', 'CARGO_WEIGHT_EXCEEDS', 'NON_STACKABLE_FLOOR_EXCEEDS'] as const
export type CapacityIssueCode = (typeof CAPACITY_ISSUE_CODES)[number]

export type CapacityCheck = {
  readonly vehicleName: string | null
  readonly vehicleVolumeM3: number | null
  readonly vehiclePayloadKg: number | null
  readonly floorAreaM2: number | null
  readonly cargoCount: number | null
  readonly cargoVolumeM3: number | null
  readonly cargoWeightKg: number | null
  readonly nonStackableCount: number | null
  readonly nonStackableFootprintM2: number | null
  /** Theo thứ tự máy chủ gửi, không trùng mã. */
  readonly issues: readonly CapacityIssueCode[]
  readonly dataWarnings: readonly DataWarning[]
}

/** Số không âm (BigDecimal có thể đến dưới dạng chuỗi); còn lại `null`. */
function amount(value: unknown): number | null {
  const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN
  return Number.isFinite(number) && number >= 0 ? number : null
}

const isIssueCode = (code: unknown): code is CapacityIssueCode => CAPACITY_ISSUE_CODES.some((item) => item === code)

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
    nonStackableCount: amount(dto.nonStackableCount),
    nonStackableFootprintM2: amount(dto.nonStackableFootprintM2),
    issues: [...new Set(codes)],
    dataWarnings: readDataWarnings(dto.dataWarnings),
  }
}

export function isCapacityRejection(error: unknown): error is ApiError {
  return isApiError(error) && error.status === 400 && error.code === CAPACITY_REJECTION_CODE
}

/** Số của lời từ chối; `null` khi không phải lời từ chối này hay tham số không đọc được (nơi gọi nói câu chung). */
export function capacityRejectionOf(error: unknown): CapacityCheck | null {
  if (!isCapacityRejection(error)) return null
  const check = capacityCheckOf(error.params)
  return check !== null && check.issues.length > 0 ? check : null
}
