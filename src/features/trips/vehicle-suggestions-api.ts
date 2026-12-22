/**
 * Gợi ý xe của máy chủ (nhóm `trips`; Review 3 giai đoạn 5). Hàm → endpoint:
 *   probeVehicleSuggestions        → POST /api/trips/vehicle-suggestions (thân rỗng — chỉ để biết máy chủ có endpoint chưa)
 *   fetchNewTripVehicleSuggestions → POST /api/trips/vehicle-suggestions
 *   fetchTripVehicleSuggestions    → GET /api/trips/{id}/vehicle-suggestions
 * Kho mẫu không có gợi ý xe (D-20): mọi hàm từ chối `NOT_SUPPORTED` mà không gọi mạng.
 */
import { api, ApiError, isApiError, isTransientApiError } from '@/lib/api-client'
import { usesBackend } from '@/lib/backend-config'
import type { VehicleSuggestions } from './vehicle-suggestion'
import { cargoRefusalOf, vehicleSuggestionsOf } from './vehicle-suggestion-dto'
import { resolveBackendTripId } from './trips-backend-api'

export { cargoRefusalOf }

const ON_BACKEND = usesBackend('trips')
const unsupported = (): Promise<never> => Promise.reject(new ApiError('NOT_SUPPORTED'))

const PATH = '/api/trips/vehicle-suggestions'

/** Máy chủ chờ dịch vụ tối ưu tới 30 giây cho lớp 2 (xếp thử): lượt gọi phải chờ lâu hơn máy chủ, và hơn mặc định 15 giây của client. */
const SUGGEST_TIMEOUT_MS = 40_000

/**
 * Máy chủ cũ chưa có endpoint: đường dẫn không có (404 không mã nghiệp vụ) hoặc khớp `GET /api/trips/{id}` nên phương thức không được hỗ
 * trợ (405). 404 có mã nghiệp vụ (yêu cầu giao, kho không tìm thấy) là máy chủ mới.
 */
function isMissingEndpoint(error: unknown): boolean {
  return isApiError(error) && (error.status === 405 || (error.status === 404 && error.code === 'NOT_FOUND'))
}

/**
 * Máy chủ có gợi ý xe cho màn lập chuyến chưa. Gửi danh sách yêu cầu giao rỗng với kho `0`: máy chủ mới từ chối (400 `INVALID_INPUT`, hay
 * lỗi nghiệp vụ khác) — vẫn là "có"; máy chủ cũ trả 404 / 405 — "chưa có", màn lập chuyến giữ form cũ. Không tạo, không ghi gì. Lỗi tạm thời
 * (mất mạng, 5xx) ném ra để nơi gọi tự quyết.
 */
// POST /api/trips/vehicle-suggestions
export async function probeVehicleSuggestions(): Promise<boolean> {
  if (!ON_BACKEND) return false
  try {
    await api().post<unknown>(PATH, { body: { originWarehouseId: 0, requirementIds: [] } })
    return true
  } catch (error) {
    if (isMissingEndpoint(error)) return false
    if (isTransientApiError(error)) throw error
    return true
  }
}

export type NewTripSuggestionInput = {
  readonly originWarehouseId: string
  /** Theo thứ tự giao — cũng là thứ tự điểm giao của chuyến sẽ tạo. */
  readonly requirementIds: readonly string[]
}

/**
 * Xe gợi ý cho chuyến chưa tạo: xe của công ty kèm kết quả ba lớp trên hàng của các yêu cầu giao (theo thứ tự) và kho xuất phát. Máy chủ
 * kiểm yêu cầu như khi gán (còn chờ, cùng công ty, cùng vùng, đủ kiện — cùng mã lỗi). Thân không phải dạng mới thì `SERVER_ERROR`.
 */
// POST /api/trips/vehicle-suggestions
export async function fetchNewTripVehicleSuggestions(input: NewTripSuggestionInput, signal?: AbortSignal): Promise<VehicleSuggestions> {
  if (!ON_BACKEND) return unsupported()
  const body = { originWarehouseId: Number(input.originWarehouseId), requirementIds: input.requirementIds.map(Number) }
  const dto = await api().post<unknown>(PATH, { body, timeoutMs: SUGGEST_TIMEOUT_MS, signal })
  const suggestions = vehicleSuggestionsOf(dto)
  if (suggestions === null) throw new ApiError('SERVER_ERROR')
  return suggestions
}

/**
 * Xe gợi ý cho chuyến Nháp / Đã lập kế hoạch: hàng hiện có của chuyến và kho xuất phát của chuyến; xe đang dùng có `current`. `null` khi
 * máy chủ chưa có gợi ý dạng mới (máy chủ cũ trả gợi ý theo loại xe ở cùng đường dẫn, hoặc không có đường dẫn) — màn bỏ phần gợi ý.
 */
// GET /api/trips/{id}/vehicle-suggestions
export async function fetchTripVehicleSuggestions(tripIdOrCode: string, signal?: AbortSignal): Promise<VehicleSuggestions | null> {
  if (!ON_BACKEND) return unsupported()
  const tripId = await resolveBackendTripId(tripIdOrCode)
  try {
    const dto = await api().get<unknown>(`/api/trips/${encodeURIComponent(tripId)}/vehicle-suggestions`, { timeoutMs: SUGGEST_TIMEOUT_MS, signal })
    return vehicleSuggestionsOf(dto)
  } catch (error) {
    if (isMissingEndpoint(error)) return null
    throw error
  }
}
