import type { BadgeDot, BadgeTone } from '@/components/ui/Badge'
import type { Presence, PresenceVehicle } from './vehicle-presence-api'

/** Hiện diện của xe theo ngữ pháp chấm V2.3: chưa xác định chờ kho xác nhận (vòng rỗng), đang ở kho xanh lá, đã rời kho đang chạy. */
export const PRESENCE_LOOK: Record<Presence['status'], { tone: BadgeTone; dot: BadgeDot }> = {
  UNKNOWN: { tone: 'neutral', dot: 'ring' },
  AT_WAREHOUSE: { tone: 'success', dot: 'solid' },
  IN_TRANSIT: { tone: 'azure', dot: 'halo' },
}

/** Trạng thái của bảng lúc vẽ nút xác nhận: kho đang chọn, còn được phân công, có lần xác nhận đang giữ, danh sách đang đọc lại / lỗi. */
export type ConfirmGate = {
  readonly warehouse: string
  readonly assigned: boolean
  readonly busy: boolean
  readonly listUnsettled: boolean
}

/**
 * Nút "Tôi xác nhận xe đang tại kho" bị khoá khi nào — đúng điều kiện của màn trước, chỉ dời ra hàm thuần: xe đang có điều chuyển,
 * kho không còn được phân công, một lần xác nhận đang giữ / đang gửi, danh sách đang đọc lại hoặc lỗi, xe không sẵn sàng khai thác (trừ
 * xe đang chạy chuyến đang xếp mà chưa xác minh hiện diện), hoặc xe đang ở một kho khác.
 */
export function confirmBlocked(v: PresenceVehicle, gate: ConfirmGate): boolean {
  return Boolean(v.active_transfer_status) || !gate.assigned || gate.busy || gate.listUnsettled
    || (v.status !== 'AVAILABLE' && !(v.status === 'IN_TRIP' && v.presence_status === 'UNKNOWN' && v.loading_trip_id))
    || (v.presence_status === 'AT_WAREHOUSE' && String(v.current_warehouse_id) !== gate.warehouse)
}

/** Xe chưa xác định hiện diện mà đang gắn chuyến đang xếp: nút xác nhận cho đúng chuyến đó. */
export function verifiesLoadingTrip(v: PresenceVehicle): boolean {
  return v.presence_status === 'UNKNOWN' && Boolean(v.loading_trip_id)
}

/** Chuyến gửi kèm lần xác nhận (như trước: chỉ khi xe chưa xác định hiện diện). */
export function loadingTripOf(v: PresenceVehicle): number | undefined {
  return v.presence_status === 'UNKNOWN' ? v.loading_trip_id ?? undefined : undefined
}
