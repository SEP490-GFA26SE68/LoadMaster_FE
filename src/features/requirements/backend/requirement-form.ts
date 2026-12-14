import { coordinateText, EMPTY_COORDINATES, parseCoordinates, type CoordinateText } from '@/components/map'
import { REQUIREMENT_PRIORITIES, type DeliveryRequirement, type RequirementChanges, type RequirementInput, type RequirementPriority } from '@/lib/mock-db'

/**
 * Phép tính thuần của form yêu cầu giao (FE-4b-02): giá trị ban đầu, kiểm tra trả **mã** lỗi theo ô (component dịch), và đầu vào gửi
 * xuống kho. Hạn nhập bằng hai ô ngày + giờ theo giờ của máy — cùng múi giờ với chỗ hiện hạn (`format.date` / `format.time`). Toạ độ
 * là chữ của hai ô vĩ độ / kinh độ của ô chọn toạ độ (FE-4b-03); để trống cả hai là yêu cầu chưa có toạ độ.
 */

export const MAX_NAME = 120
export const MAX_ADDRESS = 200
export const MAX_NOTE = 300

export type RequirementFormValues = {
  customerId: string
  originWarehouseId?: string
  expectedPackageCount: string
  destinationName: string
  address: string
  deadlineDate: string
  deadlineTime: string
  priority: RequirementPriority
  packageIds: string[]
  note: string
  coordinates: CoordinateText
}

export type RequirementFieldError =
  | 'required'
  | 'tooLong'
  | 'deadlineInvalid'
  | 'deadlinePast'
  | 'coordinatesInvalid'
  | 'invalidCount'

export type RequirementFormErrors = Partial<
  Record<keyof RequirementFormValues, RequirementFieldError>
>

const pad = (value: number) => String(value).padStart(2, '0')

const VN_DEADLINE_PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Ngày và giờ (giờ Việt Nam) của mốc ISO — khớp hạn máy chủ trả về. */
export function deadlineParts(iso: string): Pick<RequirementFormValues, 'deadlineDate' | 'deadlineTime'> {
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) {
    return { deadlineDate: '', deadlineTime: DEFAULT_DEADLINE_TIME }
  }
  const parts = VN_DEADLINE_PARTS.formatToParts(at)
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ''
  return {
    deadlineDate: `${get('year')}-${get('month')}-${get('day')}`,
    deadlineTime: `${get('hour')}:${get('minute')}`,
  }
}

type RequirementDestination = NonNullable<DeliveryRequirement['destinations']>[number]

function destinationKey(destination: RequirementDestination): string {
  return [
    destination.stopName ?? '',
    destination.address,
    destination.latitude ?? '',
    destination.longitude ?? '',
  ].join('\u0000')
}

/** Bỏ điểm trùng (API join kiện×điểm có thể lặp cùng địa chỉ). */
export function uniqueDestinationsOf(destinations: readonly RequirementDestination[]): RequirementDestination[] {
  const seen = new Set<string>()
  const unique: RequirementDestination[] = []
  for (const destination of destinations) {
    const key = destinationKey(destination)
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(destination)
  }
  return unique
}

/** Danh sách điểm giao để hiển thị (chi tiết / sửa): từ `destinations` hoặc một điểm từ cấp yêu cầu. */
export function requirementDestinationsOf(requirement: DeliveryRequirement): RequirementDestination[] {
  if (requirement.destinations && requirement.destinations.length > 0) {
    return uniqueDestinationsOf(requirement.destinations)
  }
  return [{
    stopName: requirement.destinationName || null,
    address: requirement.address,
    packageCount: requirement.expectedPackageCount ?? requirement.packageIds.length,
    ...(requirement.lat !== undefined ? { latitude: requirement.lat } : {}),
    ...(requirement.lng !== undefined ? { longitude: requirement.lng } : {}),
    deadline: requirement.deadline,
  }]
}

/** Toạ độ + hạn từng điểm khi mở form sửa (đọc từ `destinations` hoặc cấp yêu cầu). */
export function editStopSchedulesOf(requirement: DeliveryRequirement): ExcelStopValues[] {
  const destinations = requirementDestinationsOf(requirement)
  const rootCoords = coordinateText(requirement.lat, requirement.lng)
  const rootParts = deadlineParts(requirement.deadline)
  return destinations.map((destination, index) => {
    const lat = destination.latitude ?? (index === 0 ? requirement.lat : undefined)
    const lng = destination.longitude ?? (index === 0 ? requirement.lng : undefined)
    const deadline = destination.deadline ?? requirement.deadline
    const coords = coordinateText(lat, lng)
    const parts = deadlineParts(deadline)
    const useRoot = index === 0 && coords.lat === '' && coords.lng === '' && (rootCoords.lat !== '' || rootCoords.lng !== '')
    return {
      coordinates: useRoot ? rootCoords : coords,
      deadlineDate: index === 0 && !destination.deadline ? rootParts.deadlineDate : parts.deadlineDate,
      deadlineTime: index === 0 && !destination.deadline ? rootParts.deadlineTime : parts.deadlineTime,
    }
  })
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^\d{2}:\d{2}$/



/** Thời điểm ISO của ngày + giờ nhập theo giờ của máy; `null` khi thiếu hoặc sai dạng. */
export function deadlineIso(date: string, time: string): string | null {
  if (!DATE.test(date) || !TIME.test(time)) return null
  const at = new Date(`${date}T${time}:00`)
  return Number.isNaN(at.getTime()) ? null : at.toISOString()
}


/**
 * Chuyển ngày/giờ Việt Nam sang LocalDateTime
 * mà Spring Boot chấp nhận.
 *
 * Ví dụ:
 * 20/10/2026 15:00 -> 2026-10-20T15:00:00
 */
export function deadlineVietnamLocal(
  date: string,
  time: string,
): string | null {
  if (!DATE.test(date) || !TIME.test(time)) {
    return null
  }

  const [year = NaN, month = NaN, day = NaN] =
    date.split('-').map(Number)

  const [hour = NaN, minute = NaN] =
    time.split(':').map(Number)
  const validDate = new Date(Date.UTC(year, month - 1, day))

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    !Number.isFinite(hour) ||
    !Number.isFinite(minute) ||
    validDate.getUTCFullYear() !== year ||
    validDate.getUTCMonth() !== month - 1 ||
    validDate.getUTCDate() !== day ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null
  }

  return `${date}T${time}:00`
}


/** Giờ mặc định của hạn trên form tạo mới: cuối giờ hành chính. Ngày để trống cho người lập chọn. */
export const DEFAULT_DEADLINE_TIME = '17:00'

export function initialValues(requirement?: DeliveryRequirement): RequirementFormValues {
  if (!requirement) {
    return {
      customerId: '',
      expectedPackageCount: '',
      destinationName: '',
      address: '',
      deadlineDate: '',
      deadlineTime: DEFAULT_DEADLINE_TIME,
      priority: 'NORMAL',
      packageIds: [],
      note: '',
      coordinates: coordinateText(undefined, undefined),
    }
  }
  return {
    customerId: requirement.customerId ?? '',
    expectedPackageCount:
      requirement.expectedPackageCount == null
        ? ''
        : String(requirement.expectedPackageCount),
    destinationName: requirement.destinations?.[0]?.stopName ?? requirement.destinationName,
    address: requirement.destinations?.[0]?.address ?? requirement.address,
    ...deadlineParts(requirement.deadline),
    priority: requirement.priority,
    packageIds: [...requirement.packageIds],
    note: requirement.note ?? '',
    coordinates: coordinateText(requirement.lat, requirement.lng),
  }
}

/**
 * Lỗi theo ô. Hạn phải ở tương lai so với `now` — trừ khi sửa mà không đổi hạn (`original`): hạn cũ đã qua vẫn lưu được các trường
 * khác, như kho.
 */
export function validateRequirement(
  values: RequirementFormValues,
  now: Date,
  original?: Pick<DeliveryRequirement, 'deadline'>,
  options?: { readonly perDestinationSchedule?: boolean },
): RequirementFormErrors {
  const errors: RequirementFormErrors = {}

  if (!/^[1-9]\d*$/.test(values.customerId)) {
    errors.customerId = 'required'
  }

  const count = Number(values.expectedPackageCount)

  if (
    !/^[1-9]\d*$/.test(values.expectedPackageCount) ||
    !Number.isSafeInteger(count)
  ) {
    errors.expectedPackageCount = 'invalidCount'
  }

  const text = (field: 'destinationName' | 'address', max: number) => {
    const value = values[field].trim()

    if (value === '') errors[field] = 'required'
    else if (value.length > max) errors[field] = 'tooLong'
  }

  text('destinationName', MAX_NAME)
  text('address', MAX_ADDRESS)

  if (values.note.trim().length > MAX_NOTE) {
    errors.note = 'tooLong'
  }

  if (!REQUIREMENT_PRIORITIES.includes(values.priority)) {
    errors.priority = 'required'
  }

  // Kiện không bắt buộc: chọn từ kho kiện, hoặc kho nhập file kèm yêu cầu sau khi tiếp nhận hàng.

  if (!options?.perDestinationSchedule) {
    if (values.deadlineDate === '') {
      errors.deadlineDate = 'required'
    } else if (values.deadlineTime === '') {
      errors.deadlineTime = 'required'
    } else {
      const iso = deadlineIso(
        values.deadlineDate,
        values.deadlineTime,
      )

      if (iso === null) {
        errors.deadlineDate = 'deadlineInvalid'
      } else if (
        iso !== original?.deadline &&
        Date.parse(iso) <= now.getTime()
      ) {
        errors.deadlineDate = 'deadlinePast'
      }
    }

    if (
      parseCoordinates(
        values.coordinates.lat,
        values.coordinates.lng,
      ).kind === 'error'
    ) {
      errors.coordinates = 'coordinatesInvalid'
    }
  }

  return errors
}

/** Đầu vào tạo yêu cầu. Gọi sau khi `validateRequirement` không còn lỗi. Hai ô toạ độ để trống thì không gửi toạ độ. */
export function toInput(
  values: RequirementFormValues,
): RequirementInput {
  const point = parseCoordinates(
    values.coordinates.lat,
    values.coordinates.lng,
  )

  return {
    customerId: values.customerId,
    expectedPackageCount: Number(values.expectedPackageCount),
    destinationName: values.destinationName.trim(),
    address: values.address.trim(),
    deadline: deadlineIso(
      values.deadlineDate,
      values.deadlineTime,
    ) ?? '',
    priority: values.priority,
    packageIds: [...values.packageIds],
    note: values.note.trim(),
    ...(point.kind === 'ok'
      ? { lat: point.lat, lng: point.lng }
      : {}),
  }
}

/**
 * Thay đổi gửi khi sửa. Yêu cầu còn chờ xếp chuyến: mọi trường, kiện chỉ khi tập kiện đổi; hai ô toạ độ để trống là bỏ toạ độ đang có
 * (`null`). Yêu cầu đã vào chuyến: chỉ hạn và ưu tiên (mục 7.3).
 */
export function toChanges(
  values: RequirementFormValues,
  current: DeliveryRequirement,
): RequirementChanges {
  if (current.status !== 'PENDING' || current.tripId !== undefined) {
    return {}
  }

  const input = toInput(values)

  return {
    customerId: input.customerId,
    expectedPackageCount: input.expectedPackageCount,
    destinationName: input.destinationName,
    address: input.address,
    deadline: input.deadline,
    priority: input.priority,
    note: input.note,
    lat: input.lat ?? null,
    lng: input.lng ?? null,
    // Chỉ gửi tập kiện khi người lập đổi nó: gửi lại tập cũ có thể bỏ kiện kho vừa gắn vào yêu cầu
    ...(sameIds(input.packageIds, current.packageIds) ? {} : { packageIds: input.packageIds }),
  }
}

function sameIds(next: readonly string[], current: readonly string[]): boolean {
  const before = new Set(current)
  return next.length === before.size && next.every((id) => before.has(id))
}

/** Toạ độ và hạn giao từng điểm của file Excel (nhập trên form, không có trong mẫu). */
export type ExcelStopValues = {
  coordinates: CoordinateText
  deadlineDate: string
  deadlineTime: string
}

export type ExcelStopErrors = {
  deadlineDate?: RequirementFieldError
  deadlineTime?: RequirementFieldError
  coordinates?: RequirementFieldError
}

export function emptyExcelStops(count: number, deadlineDate: string, deadlineTime: string): ExcelStopValues[] {
  return Array.from({ length: count }, () => ({
    coordinates: { ...EMPTY_COORDINATES },
    deadlineDate,
    deadlineTime,
  }))
}

export function validateExcelStop(values: ExcelStopValues, now: Date): ExcelStopErrors {
  const errors: ExcelStopErrors = {}
  if (values.deadlineDate === '') errors.deadlineDate = 'required'
  else if (values.deadlineTime === '') errors.deadlineTime = 'required'
  else {
    const iso = deadlineIso(values.deadlineDate, values.deadlineTime)
    if (iso === null) errors.deadlineDate = 'deadlineInvalid'
    else if (Date.parse(iso) <= now.getTime()) errors.deadlineDate = 'deadlinePast'
  }
  if (parseCoordinates(values.coordinates.lat, values.coordinates.lng).kind === 'error') {
    errors.coordinates = 'coordinatesInvalid'
  }
  return errors
}

/** Điểm giao đủ hạn (và toạ độ không gõ dở). Toạ độ để trống vẫn đủ. */
export function isExcelStopComplete(values: ExcelStopValues, now: Date): boolean {
  const errors = validateExcelStop(values, now)
  return !errors.deadlineDate && !errors.deadlineTime && !errors.coordinates
}

export function earliestExcelDeadline(stops: readonly ExcelStopValues[]): { date: string; time: string; iso: string } | null {
  let earliest: { date: string; time: string; iso: string } | null = null
  for (const stop of stops) {
    const iso = deadlineIso(stop.deadlineDate, stop.deadlineTime)
    if (iso === null) continue
    if (earliest === null || Date.parse(iso) < Date.parse(earliest.iso)) {
      earliest = { date: stop.deadlineDate, time: stop.deadlineTime, iso }
    }
  }
  return earliest
}

export function isFieldEditable(
  _field: keyof RequirementInput,
  status?: DeliveryRequirement['status'],
): boolean {
  return status === undefined || status === 'PENDING'
}
