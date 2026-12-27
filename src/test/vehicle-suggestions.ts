/**
 * Thân phản hồi giả của gợi ý xe (`POST /api/trips/vehicle-suggestions`, `GET /api/trips/{id}/vehicle-suggestions`) theo hợp đồng Review 3
 * giai đoạn 5 — dùng chung cho test lớp API và test màn. Số là cm / kg như máy chủ trả.
 */

export type VehicleConfigBody = {
  readonly vehicleId: number
  readonly vehicleName: string
  readonly licensePlate: string
  readonly innerLength: number
  readonly innerWidth: number
  readonly innerHeight: number
  readonly doorWidth: number
  readonly doorHeight: number
  readonly maxPayloadKg: number
  readonly obstacles: readonly unknown[]
}

/** Cấu hình một xe (`TripVehicleConfigResponse`). */
export function vehicleConfig(vehicleId: number, vehicleName: string, licensePlate: string, size: readonly [number, number, number], maxPayloadKg: number): VehicleConfigBody {
  const [innerLength, innerWidth, innerHeight] = size
  return { vehicleId, vehicleName, licensePlate, innerLength, innerWidth, innerHeight, doorWidth: innerWidth, doorHeight: innerHeight, maxPayloadKg, obstacles: [] }
}

/** Ba xe của kho, nhỏ dần tới lớn: van 1 tấn, tải 2,5 tấn, tải 5 tấn. */
export const VAN = vehicleConfig(21, 'Suzuki Carry', '51D-100.01', [240, 150, 140], 1000)
export const LIGHT = vehicleConfig(22, 'Isuzu QKR', '51D-200.02', [430, 190, 190], 2500)
export const MEDIUM = vehicleConfig(23, 'Hino 300', '51D-300.03', [570, 210, 210], 5000)

/** Một xe trong danh sách gợi ý; mặc định xếp thử đủ và chọn được. */
export function suggested(vehicle: VehicleConfigBody, extra: Record<string, unknown> = {}) {
  return { vehicle, status: 'AVAILABLE', current: false, result: 'FITS', selectable: true, placed: 24, total: 24, reasons: [], ...extra }
}

/** Xe bị loại kèm lý do. */
export function excluded(vehicle: VehicleConfigBody, reasons: readonly { code: string; params?: Record<string, unknown> }[], extra: Record<string, unknown> = {}) {
  return suggested(vehicle, { result: 'EXCLUDED', selectable: false, placed: null, total: null, reasons, ...extra })
}

export const CARGO = { count: 24, totalKg: 1850, totalCm3: 9_600_000 }

/** Thân gợi ý xe; mặc định đã xếp thử và xe tải 2,5 tấn là xe nhỏ nhất xếp đủ. */
export function suggestionsBody(vehicles: readonly unknown[], extra: Record<string, unknown> = {}) {
  return { verdict: 'RECOMMENDED', packingChecked: true, cargo: CARGO, recommendedVehicleId: LIGHT.vehicleId, vehicles, ...extra }
}
