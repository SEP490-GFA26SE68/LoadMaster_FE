import type { VehicleConfig } from '@/domain/models'
import { compareText } from '@/lib/list-filter'
import { hasScheduleConflict, type VehicleSchedule } from './vehicle-schedule'

/**
 * Gợi ý xe cho một chuyến (Review 3 giai đoạn 5) — kiểu của app và luật thuần, không React, không mạng. Máy chủ chạy ba lớp: lớp 1 lọc
 * nhanh (tải trọng, thể tích, kiện không lọt thùng hay cửa; xe phải rảnh và đang ở kho xuất phát), lớp 2 xếp thử nhanh trên từng xe theo thể
 * tích thùng tăng dần, lớp 3 nằm trong job tối ưu gói Toàn diện AI (`smallerVehicle` của job). App chỉ vẽ đúng điều máy chủ trả.
 */

/**
 * Kết luận của cả danh sách: `RECOMMENDED` có xe xếp thử đủ · `NOT_FOUND` có xe qua lớp 1 nhưng chưa xe nào xếp thử đủ ("chưa tìm ra") ·
 * `CANNOT_FIT` không xe rảnh nào qua lớp 1 ("chắc chắn không vừa") · `NO_VEHICLE` không có xe rảnh ở kho · `UNCHECKED` chưa xếp thử
 * (cờ Review 3 tắt hoặc dịch vụ tối ưu lỗi — chỉ có lớp 1).
 */
export const SUGGESTION_VERDICTS = ['RECOMMENDED', 'NOT_FOUND', 'CANNOT_FIT', 'NO_VEHICLE', 'UNCHECKED'] as const
export type SuggestionVerdict = (typeof SUGGESTION_VERDICTS)[number]

/**
 * Kết quả của một xe: `RECOMMENDED` xe nhỏ nhất xếp thử đủ (đúng một xe) · `FITS` xếp thử đủ, lớn hơn · `NOT_TRIED` qua lớp 1, chưa kịp xếp thử
 * · `SHORT` xếp thử thiếu kiện (chỉ khi kết luận là "chưa tìm ra", vẫn chọn được) · `EXCLUDED` bị loại, kèm lý do.
 */
export const SUGGESTION_RESULTS = ['RECOMMENDED', 'FITS', 'NOT_TRIED', 'SHORT', 'EXCLUDED'] as const
export type SuggestionResult = (typeof SUGGESTION_RESULTS)[number]

/**
 * Lý do loại một xe, đã đọc chặt tham số (mã lạ bị bỏ ở lớp `-api`, không bao giờ hiện mã thô). Lớp 1: kiện không lọt, quá thể tích, quá tải,
 * quá tải trục (khi cờ Review 3 tắt); xe không rảnh: đang chạy chuyến khác, không ở kho xuất phát, không sẵn sàng (bảo dưỡng, ngừng dùng);
 * chắc chắn không xếp được hết hàng; lớp 2: xếp thử không đủ.
 */
export type SuggestionReason =
  | { readonly code: 'CARGO_TOO_LARGE'; readonly count: number; readonly packageIds: readonly string[] }
  | { readonly code: 'CARGO_VOLUME_EXCEEDED'; readonly totalCm3: number; readonly cargoCm3: number }
  | { readonly code: 'CARGO_WEIGHT_EXCEEDED'; readonly totalKg: number; readonly maxPayloadKg: number; readonly overKg: number }
  | { readonly code: 'AXLE_CAPACITY_EXCEEDED'; readonly totalKg: number; readonly capacityKg: number; readonly overKg: number }
  | { readonly code: 'VEHICLE_BUSY'; readonly tripCode: string | null }
  | { readonly code: 'VEHICLE_NOT_AT_WAREHOUSE' }
  | { readonly code: 'VEHICLE_UNAVAILABLE'; readonly status: VehicleUnavailableStatus | null }
  | { readonly code: 'PACKING_SHORT'; readonly placed: number; readonly total: number }
  /** Chắc chắn không xếp được hết hàng theo kích thước, khối lượng và vật cản trong thùng — chưa cần xếp thử. */
  | { readonly code: 'PACKING_CANNOT_FIT' }
  /** Mã máy chủ gửi mà app chưa biết (hay tham số sai dạng): một câu chung, không bao giờ mã thô. */
  | { readonly code: 'UNKNOWN' }

/** Trạng thái xe không sẵn sàng có câu riêng; trạng thái lạ thì câu chung "không sẵn sàng". */
export const UNAVAILABLE_STATUSES = ['MAINTENANCE', 'RETIRED'] as const
export type VehicleUnavailableStatus = (typeof UNAVAILABLE_STATUSES)[number]

/** Trạng thái xe để vẽ chip, cùng ngữ pháp với Đội xe; `null` khi máy chủ trả trạng thái lạ. */
export type SuggestionVehicleStatus = 'available' | 'in_use' | 'maintenance' | 'retired'

export type VehicleSuggestion = {
  readonly vehicle: VehicleConfig
  readonly status: SuggestionVehicleStatus | null
  /** Xe đang dùng của chuyến (chỉ ở gợi ý của chuyến đã có): vẫn được đánh giá như mọi xe. */
  readonly current: boolean
  readonly result: SuggestionResult
  /** Máy chủ quyết; xe `EXCLUDED` không bao giờ chọn được. */
  readonly selectable: boolean
  /** Số kiện xếp thử được; `null` khi chưa xếp thử. */
  readonly placed: number | null
  readonly total: number | null
  readonly reasons: readonly SuggestionReason[]
  /** Lịch của xe với chuyến khác. Trùng lịch là cảnh báo, không chặn chọn. */
  readonly schedule: VehicleSchedule
}

export type SuggestionCargo = { readonly count: number; readonly totalKg: number; readonly totalCm3: number }

export type VehicleSuggestions = {
  readonly verdict: SuggestionVerdict
  /** Lớp 2 đã chạy; `false` là chỉ có lớp 1 (chưa xếp thử). */
  readonly packingChecked: boolean
  readonly cargo: SuggestionCargo
  /** Xe nhỏ nhất xếp thử đủ; `null` khi không có (hoặc mã máy chủ trả không nằm trong danh sách chọn được). */
  readonly recommendedVehicleId: string | null
  /** Đúng thứ tự máy chủ trả: xe chọn được không trùng lịch theo thể tích thùng tăng dần, rồi xe trùng lịch, rồi xe bị loại. */
  readonly vehicles: readonly VehicleSuggestion[]
}

/** Thể tích lòng thùng (cm³). */
export function cargoSpaceCm3(vehicle: Pick<VehicleConfig, 'innerLengthCm' | 'innerWidthCm' | 'innerHeightCm'>): number {
  return vehicle.innerLengthCm * vehicle.innerWidthCm * vehicle.innerHeightCm
}

/** Kết quả xếp thử để nói bằng số: xếp được bao nhiêu kiện, và hàng chiếm bao nhiêu phần trăm lòng thùng của chính xe đó. */
export type TrialFill = { readonly placed: number; readonly total: number; readonly percent: number | null }

/**
 * `null` khi không có gì để nói bằng số: chưa xếp thử, máy chủ không gửi số, hay xe bị loại (lý do loại xe đã nói). Phần trăm chỉ có khi xếp đủ:
 * thiếu kiện thì máy chủ không trả thể tích của phần xếp được. Tổng hàng và lòng thùng cùng là cm³; số vô lý (không có thể tích, trên 100 %)
 * thì bỏ phần trăm.
 */
export function trialFill(item: VehicleSuggestion, cargo: SuggestionCargo): TrialFill | null {
  const { placed, total } = item
  if (item.result === 'EXCLUDED' || item.result === 'NOT_TRIED' || placed === null || total === null || total <= 0) return null
  const percent = placed < total || cargo.totalCm3 <= 0 ? null : (cargo.totalCm3 / cargoSpaceCm3(item.vehicle)) * 100
  return { placed, total, percent: percent !== null && percent <= 100 ? percent : null }
}

/** Thứ tự "xe nhỏ hơn" (G12): thể tích lòng thùng, rồi tải trọng, rồi tên xe. */
export function compareVehicleSize(a: VehicleConfig, b: VehicleConfig): number {
  return cargoSpaceCm3(a) - cargoSpaceCm3(b) || a.maxPayloadKg - b.maxPayloadKg || compareText(a.name, b.name)
}

const isFree = (item: VehicleSuggestion) => !hasScheduleConflict(item.schedule)

/** Xe đề xuất: xe máy chủ đề xuất; xe đó trùng lịch mà còn xe không trùng lịch cũng xếp đủ thì lấy xe đầu tiên trong số đó. */
export function recommendedVehicle(suggestions: VehicleSuggestions): VehicleSuggestion | null {
  const recommended = suggestions.vehicles.find((item) => item.vehicle.id === suggestions.recommendedVehicleId) ?? null
  if (recommended === null || isFree(recommended)) return recommended
  return suggestions.vehicles.find((item) => item.selectable && item.result === 'FITS' && isFree(item)) ?? recommended
}

/**
 * Xe chọn sẵn của form tạo chuyến: xe đề xuất (`RECOMMENDED`); chưa xếp thử (`UNCHECKED`) thì xe chọn được đầu danh sách — nhỏ nhất qua
 * lớp 1 (G6) —, xe trùng lịch chỉ khi mọi xe chọn được đều trùng. "Chưa tìm ra", "chắc chắn không vừa", "không có xe" thì không chọn sẵn xe nào: người dùng tự quyết.
 */
export function preselectedVehicleId(suggestions: VehicleSuggestions): string | null {
  if (suggestions.verdict === 'RECOMMENDED') return recommendedVehicle(suggestions)?.vehicle.id ?? null
  if (suggestions.verdict !== 'UNCHECKED') return null
  const open = suggestions.vehicles.filter((item) => item.selectable && !item.current)
  return (open.find(isFree) ?? open[0])?.vehicle.id ?? null
}

/** Có xe trùng lịch nhỏ hơn xe đứng đầu: "nhỏ nhất" trên màn chỉ tính trong các xe không trùng lịch, màn phải nói ra. */
export function smallestSkipsConflicts(suggestions: VehicleSuggestions): boolean {
  if (suggestions.verdict !== 'RECOMMENDED' && suggestions.verdict !== 'UNCHECKED') return false
  const top = suggestions.verdict === 'RECOMMENDED' ? recommendedVehicle(suggestions)
    : suggestions.vehicles.find((item) => item.selectable && isFree(item))
  if (!top || !isFree(top)) return false
  return suggestions.vehicles.some((item) =>
    item.selectable && item.result !== 'SHORT' && !isFree(item) && compareVehicleSize(item.vehicle, top.vehicle) < 0)
}

/** Xe đang chọn, và xe đó do app chọn sẵn (`auto`) hay người dùng tự chọn. */
export type VehiclePick = { readonly vehicleId: string; readonly auto: boolean }

/**
 * Xe chọn sau khi danh sách gợi ý đổi (đổi kho, giờ xuất phát, danh sách hay thứ tự yêu cầu giao). Người dùng đã tự chọn mà xe đó vẫn chọn được thì
 * giữ; không còn chọn được thì bỏ chọn và báo (`dropped`), không chọn sẵn xe khác thay. Chưa tự chọn thì chọn sẵn theo `preselectedVehicleId`.
 */
export function nextVehiclePick(pick: VehiclePick, suggestions: VehicleSuggestions): VehiclePick & { readonly dropped: boolean } {
  if (pick.vehicleId !== '' && !pick.auto) {
    const still = suggestions.vehicles.some((item) => item.vehicle.id === pick.vehicleId && item.selectable)
    return still ? { ...pick, dropped: false } : { vehicleId: '', auto: false, dropped: true }
  }
  return { vehicleId: preselectedVehicleId(suggestions) ?? '', auto: true, dropped: false }
}

/**
 * Xe lớn hơn kế tiếp (G11) khi phương án tốt nhất còn thiếu kiện: trong các xe chọn được (không phải xe đang dùng) có thùng lớn hơn xe đang
 * dùng, xe nhỏ nhất theo G12, xe không trùng lịch trước. Không biết xe đang dùng (không có trong danh sách) hay không có xe nào lớn hơn thì `null`.
 */
export function nextLargerVehicle(suggestions: VehicleSuggestions): VehicleSuggestion | null {
  const current = suggestions.vehicles.find((item) => item.current)
  if (!current) return null
  const space = cargoSpaceCm3(current.vehicle)
  const larger = suggestions.vehicles
    .filter((item) => item.selectable && !item.current && cargoSpaceCm3(item.vehicle) > space)
    .toSorted((a, b) => compareVehicleSize(a.vehicle, b.vehicle))
  const next = larger[0] ?? null
  if (next === null || isFree(next)) return next
  return larger.find((item) => isFree(item) && item.result !== 'SHORT') ?? next
}
