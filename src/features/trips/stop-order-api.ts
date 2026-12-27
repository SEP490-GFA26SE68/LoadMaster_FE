/**
 * Hàm → endpoint backend. Kho mẫu có cùng lệnh, cùng luật.
 *   confirmStopOrder → POST /api/trips/{id}/confirm-stop-order
 */
import { api } from '@/lib/api-client'
import { usesBackend } from '@/lib/backend-config'
import { isoFromBackendOrNull } from '@/lib/backend-time'
import { getMockDb, type StopOrderWarning } from '@/lib/mock-db'

const ON_BACKEND = usesBackend('trips')
/**
 * Lệnh này có thể chờ khoá của chuyến (đo ở máy chủ: khoảng 8 giây) rồi chờ dịch vụ bản đồ tới 10 giây, tổng chừng 18 giây — quá giới hạn mặc
 * định 15 giây của app. Hết 30 giây vẫn chưa có trả lời thì màn đọc lại chuyến (`useStopOrder`), không coi là thất bại.
 */
const CONFIRM_TIMEOUT_MS = 30_000

/** Vì sao chưa có giờ đến; `OTHER` là lý do máy chủ mới thêm mà app chưa có câu riêng — màn nói một câu chung. */
export type StopOrderNotice = StopOrderWarning | 'OTHER'

export type ConfirmedStop = { stopId: string; number: number; plannedArrival: string | null }

export type StopOrderOutcome = {
  /** Thứ tự vừa chốt khác thứ tự đang lưu. */
  orderChanged: boolean
  /** Có phương án xếp hàng vừa thành lỗi thời. */
  loadPlansMarkedStale: boolean
  /** Có quãng đường và giờ đến cho đúng thứ tự vừa chốt. */
  routeAvailable: boolean
  stops: readonly ConfirmedStop[]
  warnings: readonly StopOrderNotice[]
}

type ConfirmStopOrderDto = {
  orderChanged?: boolean
  loadPlansMarkedStale?: boolean
  routeAvailable?: boolean
  stops?: { stopId: number; stopSequence: number; plannedArrival?: string | null }[] | null
  warnings?: unknown[] | null
}

const KNOWN: readonly unknown[] = ['MISSING_STOP_COORDINATES', 'ROUTE_SERVICE_UNAVAILABLE'] satisfies StopOrderWarning[]

function noticesOf(codes: readonly unknown[]): StopOrderNotice[] {
  return [...new Set(codes.map((code) => (KNOWN.includes(code) ? (code as StopOrderWarning) : 'OTHER')))]
}

/**
 * Chốt thứ tự điểm giao: `stopIds` là mã của mọi điểm, theo thứ tự giao. Chuyến Nháp thành Đã lập kế hoạch dù chưa tính được tuyến
 * (`routeAvailable`, `warnings`); gọi lại cùng thứ tự không đổi gì, nên thử lại sau khi mất mạng là an toàn.
 */
// POST /api/trips/{id}/confirm-stop-order
export async function confirmStopOrder(tripId: string, stopIds: readonly string[]): Promise<StopOrderOutcome> {
  if (!ON_BACKEND) return getMockDb().confirmStopOrder(tripId, stopIds)
  const dto = await api().post<ConfirmStopOrderDto | null>(`/api/trips/${encodeURIComponent(tripId)}/confirm-stop-order`, {
    body: { stopIds: stopIds.map(Number) },
    timeoutMs: CONFIRM_TIMEOUT_MS,
  })
  return {
    orderChanged: dto?.orderChanged === true,
    loadPlansMarkedStale: dto?.loadPlansMarkedStale === true,
    routeAvailable: dto?.routeAvailable === true,
    stops: (Array.isArray(dto?.stops) ? dto.stops : []).map((stop) => ({
      stopId: String(stop.stopId),
      number: stop.stopSequence,
      plannedArrival: isoFromBackendOrNull(stop.plannedArrival),
    })),
    warnings: noticesOf(Array.isArray(dto?.warnings) ? dto.warnings : []),
  }
}
