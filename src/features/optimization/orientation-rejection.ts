import { isApiError, type ApiError } from '@/lib/api-client'

/**
 * Lời từ chối trước khi chạy của `POST /api/trips/{tripId}/optimize-loading`: 400 `PACKAGE_ORIENTATION_INVALID` — có kiện của chuyến mang
 * "Hướng đặt" mà dịch vụ tối ưu không đọc được. Máy chủ không tạo job, không trừ credit. Tham số (`errors` của phong bì): `tripId` (số),
 * `packageIds` (≤ 50, tăng dần), `packageCodes` (cùng thứ tự), `invalidCount` (tổng, có thể lớn hơn số đã liệt kê). Hàm thuần.
 */

export const ORIENTATION_REJECTION_CODE = 'PACKAGE_ORIENTATION_INVALID'

/** Máy chủ liệt kê tối đa từng ấy kiện. */
const MAX_LISTED = 50
const MAX_CODE_LENGTH = 100

export type OrientationRejection = {
  /** Mã in trên nhãn của các kiện máy chủ liệt kê, theo thứ tự máy chủ gửi. */
  readonly packageCodes: readonly string[]
  /** Tổng số kiện sai hướng đặt. */
  readonly invalidCount: number
}

export function isOrientationRejection(error: unknown): error is ApiError {
  return isApiError(error) && error.status === 400 && error.code === ORIENTATION_REJECTION_CODE
}

const positiveInteger = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0

/**
 * Đọc tham số của lời từ chối. `null` khi không phải lời từ chối này, hoặc tham số sai dạng (thiếu, sai kiểu, hai danh sách lệch độ dài,
 * mã trống hay quá dài, tổng nhỏ hơn số đã liệt kê): nơi gọi khi đó chỉ nói câu chung, không bao giờ in chữ thô của máy chủ.
 */
export function orientationRejectionOf(error: unknown): OrientationRejection | null {
  if (!isOrientationRejection(error)) return null
  const { tripId, packageIds, packageCodes, invalidCount } = error.params
  if (!positiveInteger(tripId) || !Array.isArray(packageIds) || !Array.isArray(packageCodes)) return null
  if (packageIds.length === 0 || packageIds.length > MAX_LISTED || packageCodes.length !== packageIds.length) return null
  if (!packageIds.every(positiveInteger)) return null
  const codes = packageCodes.map((code) => (typeof code === 'string' ? code.trim() : ''))
  if (codes.some((code) => code.length === 0 || code.length > MAX_CODE_LENGTH)) return null
  if (!positiveInteger(invalidCount) || invalidCount < codes.length) return null
  return { packageCodes: codes, invalidCount }
}
