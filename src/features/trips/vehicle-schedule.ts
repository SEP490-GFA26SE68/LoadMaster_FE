import { isoFromBackendOrNull } from '@/lib/backend-time'

/** Lịch của một xe so với chuyến đang lập, theo máy chủ. Trùng lịch chỉ là cảnh báo: xe vẫn chọn được, nhưng đứng sau mọi xe không trùng. */
export type ScheduleConflict = { readonly tripCode: string; readonly departureAt: string }

export type VehicleSchedule = {
  /** Chuyến Nháp / Đã lập kế hoạch khác đang gắn xe, xuất phát cùng ngày. */
  readonly conflicts: readonly ScheduleConflict[]
  /** Mã các chuyến khác đang gắn xe mà chưa có giờ xuất phát: chỉ ghi "chưa rõ giờ", không phải trùng lịch. */
  readonly unknown: readonly string[]
}

export const NO_SCHEDULE: VehicleSchedule = { conflicts: [], unknown: [] }

const textOf = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null)

function conflictOf(item: unknown): ScheduleConflict[] {
  if (typeof item !== 'object' || item === null) return []
  const { tripCode, departureTime } = item as { readonly tripCode?: unknown; readonly departureTime?: unknown }
  const code = textOf(tripCode)
  const departureAt = isoFromBackendOrNull(textOf(departureTime))
  return code === null || departureAt === null ? [] : [{ tripCode: code, departureAt }]
}

/** Đọc lỏng: máy chủ cũ không trả thì rỗng, phần tử sai dạng bị bỏ. */
export function scheduleOf(dto: { readonly scheduleConflicts?: unknown; readonly scheduleUnknown?: unknown }): VehicleSchedule {
  return {
    conflicts: Array.isArray(dto.scheduleConflicts) ? dto.scheduleConflicts.flatMap(conflictOf) : [],
    unknown: Array.isArray(dto.scheduleUnknown) ? dto.scheduleUnknown.flatMap((code) => textOf(code) ?? []) : [],
  }
}

export function hasScheduleConflict(schedule: VehicleSchedule | undefined): boolean {
  return (schedule?.conflicts.length ?? 0) > 0
}

/** Có gì để ghi dưới xe không (trùng lịch, hay chuyến chưa rõ giờ). */
export function hasScheduleNotes(schedule: VehicleSchedule | undefined): boolean {
  return hasScheduleConflict(schedule) || (schedule?.unknown.length ?? 0) > 0
}
