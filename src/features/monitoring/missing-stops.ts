import { isApiError } from '@/lib/api-client'
import { isMockDbError, type MockDbErrorParams } from '@/lib/mock-db'

/** Lệnh bị từ chối vì có điểm chưa có toạ độ, dù lời từ chối có kèm điểm nào hay không. */
export const isMissingCoordinates = (failure: unknown) => (isMockDbError(failure) || isApiError(failure)) && failure.code === 'MISSING_STOP_COORDINATES'

/**
 * Điểm chưa có toạ độ khi kho mẫu hoặc máy chủ từ chối `MISSING_STOP_COORDINATES` — máy chủ trả `errors.stopIds` là mã số điểm, cùng mã với
 * điểm của bảng; lỗi khác hoặc không kèm điểm là `null`.
 */
export function missingStops(failure: unknown): string[] | null {
  if (isMockDbError(failure) && failure.code === 'MISSING_STOP_COORDINATES') return (failure.params as MockDbErrorParams['MISSING_STOP_COORDINATES']).stopIds
  if (!isApiError(failure) || failure.code !== 'MISSING_STOP_COORDINATES') return null
  const { stopIds } = failure.params
  return Array.isArray(stopIds) && stopIds.length > 0 ? stopIds.map(String) : null
}
