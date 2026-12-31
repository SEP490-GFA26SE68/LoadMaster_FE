import { configVehicleOf, type BackendVehicleConfig } from '@/features/fleet/fleet-dto'
import { isApiError } from '@/lib/api-client'
import { scheduleOf } from './vehicle-schedule'
import {
  SUGGESTION_RESULTS,
  SUGGESTION_VERDICTS,
  UNAVAILABLE_STATUSES,
  type SuggestionReason,
  type SuggestionResult,
  type SuggestionVehicleStatus,
  type SuggestionVerdict,
  type VehicleSuggestion,
  type VehicleSuggestions,
} from './vehicle-suggestion'

/**
 * DTO gợi ý xe của máy chủ (`POST /api/trips/vehicle-suggestions`, `GET /api/trips/{id}/vehicle-suggestions`) và lý do từ chối
 * `VEHICLE_CANNOT_CARRY_CARGO`, đổi sang kiểu của app. Chỉ `vehicle-suggestions-api.ts` import file này. Đọc chặt phần quyết định (kết luận,
 * kết quả, chọn được), đọc lỏng phần còn lại; mã lý do lạ hay tham số sai dạng thành một câu chung (`UNKNOWN`, một lần mỗi xe), không bao giờ đưa mã thô lên màn.
 */

export type BackendReasonDto = { readonly code?: unknown; readonly params?: unknown }

export type BackendSuggestedVehicleDto = {
  readonly vehicle?: BackendVehicleConfig | null
  readonly status?: string | null
  readonly current?: boolean | null
  readonly result?: string | null
  readonly selectable?: boolean | null
  readonly placed?: number | null
  readonly total?: number | null
  readonly reasons?: readonly BackendReasonDto[] | null
  readonly scheduleConflicts?: unknown
  readonly scheduleUnknown?: unknown
}

export type BackendVehicleSuggestionsDto = {
  readonly verdict?: string | null
  readonly packingChecked?: boolean | null
  readonly cargo?: { readonly count?: number | null; readonly totalKg?: number | string | null; readonly totalCm3?: number | string | null } | null
  readonly recommendedVehicleId?: string | number | null
  readonly vehicles?: readonly BackendSuggestedVehicleDto[] | null
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Số không âm đọc được (số hay chuỗi số của `BigDecimal`); không thì `null`. */
function amountOf(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  if (typeof value === 'string' && value.trim() === '') return null
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : null
}

function countOf(value: unknown): number | null {
  const number = amountOf(value)
  return number !== null && Number.isInteger(number) ? number : null
}

const textOf = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null)

function oneOf<T extends string>(values: readonly T[], value: unknown): T | null {
  return values.find((item) => item === value) ?? null
}

/** Một lý do; mã lạ hay thiếu tham số bắt buộc thì `null` (`readReasons` đổi thành câu chung). */
export function reasonOf(dto: BackendReasonDto): SuggestionReason | null {
  const p = isRecord(dto.params) ? dto.params : {}
  switch (dto.code) {
    case 'CARGO_TOO_LARGE': {
      const packageIds = Array.isArray(p.packageIds) ? p.packageIds.map((id) => String(id)) : []
      const count = countOf(p.count) ?? packageIds.length
      return count > 0 ? { code: 'CARGO_TOO_LARGE', count, packageIds } : null
    }
    case 'CARGO_VOLUME_EXCEEDED': {
      const totalCm3 = amountOf(p.totalCm3)
      const cargoCm3 = amountOf(p.cargoCm3)
      return totalCm3 === null || cargoCm3 === null ? null : { code: 'CARGO_VOLUME_EXCEEDED', totalCm3, cargoCm3 }
    }
    case 'CARGO_WEIGHT_EXCEEDED': {
      const totalKg = amountOf(p.totalKg)
      const maxPayloadKg = amountOf(p.maxPayloadKg)
      return totalKg === null || maxPayloadKg === null
        ? null
        : { code: 'CARGO_WEIGHT_EXCEEDED', totalKg, maxPayloadKg, overKg: amountOf(p.overKg) ?? Math.max(0, totalKg - maxPayloadKg) }
    }
    case 'AXLE_CAPACITY_EXCEEDED': {
      const totalKg = amountOf(p.totalKg)
      const capacityKg = amountOf(p.capacityKg)
      return totalKg === null || capacityKg === null
        ? null
        : { code: 'AXLE_CAPACITY_EXCEEDED', totalKg, capacityKg, overKg: amountOf(p.overKg) ?? Math.max(0, totalKg - capacityKg) }
    }
    case 'VEHICLE_BUSY':
      return { code: 'VEHICLE_BUSY', tripCode: textOf(p.tripCode) }
    case 'VEHICLE_NOT_AT_WAREHOUSE':
      return { code: 'VEHICLE_NOT_AT_WAREHOUSE' }
    case 'VEHICLE_UNAVAILABLE':
      return { code: 'VEHICLE_UNAVAILABLE', status: oneOf(UNAVAILABLE_STATUSES, p.status) }
    case 'PACKING_SHORT': {
      const placed = countOf(p.placed)
      const total = countOf(p.total)
      return placed === null || total === null || total === 0 ? null : { code: 'PACKING_SHORT', placed, total }
    }
    case 'PACKING_CANNOT_FIT':
      return { code: 'PACKING_CANNOT_FIT' }
    default:
      return null
  }
}

/** Chip của xe: đang chạy chuyến khác là `in_use` (như hộp Đổi xe), không thì theo trạng thái của đội xe. */
function statusOf(dto: BackendSuggestedVehicleDto, reasons: readonly SuggestionReason[]): SuggestionVehicleStatus | null {
  if (reasons.some((reason) => reason.code === 'VEHICLE_BUSY')) return 'in_use'
  switch (dto.status) {
    case 'AVAILABLE': return 'available'
    case 'IN_TRIP': return 'in_use'
    case 'MAINTENANCE': return 'maintenance'
    case 'RETIRED': return 'retired'
    default: return null
  }
}

function suggestedVehicleOf(dto: BackendSuggestedVehicleDto): VehicleSuggestion | null {
  const result: SuggestionResult | null = oneOf(SUGGESTION_RESULTS, dto.result)
  if (!isRecord(dto.vehicle) || result === null) return null
  const reasons = readReasons(Array.isArray(dto.reasons) ? dto.reasons : [])
  return {
    vehicle: configVehicleOf(dto.vehicle),
    status: statusOf(dto, reasons),
    current: dto.current === true,
    result,
    // Xe bị loại không bao giờ chọn được, dù máy chủ gửi gì
    selectable: dto.selectable === true && result !== 'EXCLUDED',
    placed: countOf(dto.placed),
    total: countOf(dto.total),
    reasons,
    schedule: scheduleOf(dto),
  }
}

/**
 * Danh sách gợi ý của app; `null` khi thân không phải dạng mới — máy chủ cũ trả dạng gợi ý theo loại xe (`current` / `smaller` / `larger`)
 * ở cùng đường dẫn `GET`. Xe trùng mã chỉ giữ dòng đầu; xe được gợi ý phải là xe chọn được trong danh sách.
 */
export function vehicleSuggestionsOf(dto: unknown): VehicleSuggestions | null {
  if (!isRecord(dto)) return null
  const body = dto as BackendVehicleSuggestionsDto
  const verdict: SuggestionVerdict | null = oneOf(SUGGESTION_VERDICTS, body.verdict)
  if (verdict === null || !Array.isArray(body.vehicles)) return null
  const seen = new Set<string>()
  const vehicles = body.vehicles.flatMap((item): VehicleSuggestion[] => {
    const vehicle = suggestedVehicleOf(item)
    if (vehicle === null || seen.has(vehicle.vehicle.id)) return []
    seen.add(vehicle.vehicle.id)
    return [vehicle]
  })
  const recommended = body.recommendedVehicleId == null ? null : String(body.recommendedVehicleId)
  return {
    verdict,
    packingChecked: body.packingChecked === true,
    cargo: {
      count: countOf(body.cargo?.count) ?? 0,
      totalKg: amountOf(body.cargo?.totalKg) ?? 0,
      totalCm3: amountOf(body.cargo?.totalCm3) ?? 0,
    },
    recommendedVehicleId: vehicles.some((item) => item.vehicle.id === recommended && item.selectable) ? recommended : null,
    vehicles,
  }
}

/**
 * Lý do máy chủ từ chối xe khi tạo chuyến, gán thêm yêu cầu giao hay đổi xe (`VEHICLE_CANNOT_CARRY_CARGO`, `errors.issues` cùng dạng với
 * `reasons`). Lỗi khác, hay `issues` không đọc được dòng nào, thì `null` — màn nói câu chung của `apiErrors`; đọc được một phần thì dòng lạ thành câu chung.
 */
export function cargoRefusalOf(error: unknown): readonly SuggestionReason[] | null {
  if (!isApiError(error) || error.code !== 'VEHICLE_CANNOT_CARRY_CARGO') return null
  const issues = error.params.issues
  if (!Array.isArray(issues)) return null
  const reasons = readReasons(issues)
  return reasons.every((reason) => reason.code === 'UNKNOWN') ? null : reasons
}

/** Các lý do đọc được theo thứ tự máy chủ; có dòng không đọc được (mã lạ, tham số sai dạng) thì thêm đúng một câu chung ở cuối. */
function readReasons(list: readonly unknown[]): SuggestionReason[] {
  const read = list.map((item) => (isRecord(item) ? reasonOf(item) : null))
  const reasons = read.filter((reason): reason is SuggestionReason => reason !== null)
  return read.length > reasons.length ? [...reasons, { code: 'UNKNOWN' }] : reasons
}
