import { ApiError, apiFetch } from '@/lib/api-client'
import { usesBackend } from '@/lib/backend-config'
import type { DeliveryRequirement, PackageType, RequirementStatus, Trip } from '@/lib/mock-db'
import { fetchAllPages } from '@/lib/api-page'
import { assignBackendRequirementToTrip, type TripStopApiResponse } from '@/features/trips/trips-backend-api'
import { tripRowOf, type TripDto } from '@/features/trips/trips-dto'
import { fetchPackages, type CargoPackage } from '@/features/package-pool/backend/packages-api'
import { decimalOrNull } from '@/features/package-pool/backend/package-types-api'
import { isRegion, type Region } from '@/lib/mock-db/region-model'
import { requirementFromApi, type DeliveryRequirementApi } from './requirement-dto'

/**
 * Yêu cầu giao của máy chủ (nhóm `trips`). Đọc ở đây; ghi ở `requirement-writes-api.ts` (xuất lại bên dưới để màn import một chỗ).
 *
 * | Hàm                       | Endpoint                                                  |
 * |---------------------------|-----------------------------------------------------------|
 * | listDeliveryRequirements  | GET /api/delivery-requirements                            |
 * | getDeliveryRequirement    | GET /api/delivery-requirements/{id}                       |
 * | fetchAssignableTrips      | GET /api/trips?status=DRAFT                               |
 * | assignRequirementToTrip   | POST /api/trips/{tripId}/delivery-requirements/{requirementId} |
 */
export {
  createDeliveryRequirement,
  createDeliveryRequirementFromExcel,
  deleteDeliveryRequirement,
  extendRequirementDeadline,
  unassignRequirementFromTrip,
  updateDeliveryRequirement,
  updateRequirementCoordinates,
  updateRequirementSchedule,
  type ExtendRequirementDeadlineInput,
  type RequirementCoordinatesInput,
  type UnassignRequirementInput,
  type UpdateRequirementScheduleInput,
} from './requirement-writes-api'

type RequirementPageApi = {
  success: boolean
  data: DeliveryRequirementApi[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  last: boolean
}

type RequirementDetailApi = {
  success: boolean
  data: DeliveryRequirementApi
}

function requirementRowFromApi(api: DeliveryRequirementApi): RequirementRow {
  const requirement = requirementFromApi(api)
  return {
    requirement,
    // Kho bỏ kiện của yêu cầu khỏi chuyến (thiếu, hỏng) mà yêu cầu vẫn trong chuyến: giao thiếu (D-92, suy lúc đọc)
    status: api.shortDelivered === true && requirement.tripId !== undefined ? 'PARTIAL' : requirement.status,
    closed: false,
    packages: [],
    totalKg: 0,
    trip: undefined,
    stopNumber: undefined,
    createdByName: api.createdByName?.trim() || null,
    region: isRegion(api.region) ? api.region : null,
    weightKg: positiveKg(api.totalWeightKg),
  }
}

/** Tổng khối lượng máy chủ trả ở danh sách; danh sách hiện không đọc khối lượng từng kiện nên thường vắng — không bao giờ coi vắng là 0. */
function positiveKg(value: DeliveryRequirementApi['totalWeightKg']): number | null {
  const kg = decimalOrNull(value)
  return kg !== null && kg > 0 ? kg : null
}

function packageViewFromApi(pkg: CargoPackage): RequirementPackageView {
  return {
    id: pkg.id,
    packageCode: pkg.packageCode,
    lengthCm: pkg.lengthCm,
    widthCm: pkg.widthCm,
    heightCm: pkg.heightCm,
    weightKg: pkg.weightKg,
    handlingClass: pkg.handlingClass,
    destination: pkg.destination,
    status: pkg.status,
  }
}

export type RequirementPackageView = {
  id: string
  packageCode: string
  lengthCm: number
  widthCm: number
  heightCm: number
  weightKg: number
  handlingClass: CargoPackage['handlingClass']
  destination: string
  status: CargoPackage['status']
}

export type RequirementPackage = {
  readonly package: RequirementPackageView
  readonly type: PackageType | undefined
}

/** Một yêu cầu kèm kiện (kèm loại kiện nếu kiện gắn loại), trạng thái hiển thị, tổng khối lượng, chuyến đang chở và người lập. */
export type RequirementRow = {
  readonly requirement: DeliveryRequirement
  /** Trạng thái kho ghi, cộng "Đã giao" / "Giao thiếu" suy từ kiện (mục 7.3). */
  readonly status: RequirementStatus
  /** Đã giao xong: hạn và ưu tiên không sửa được nữa. */
  readonly closed: boolean
  readonly packages: readonly RequirementPackage[]
  readonly totalKg: number
  readonly trip: Pick<Trip, 'id' | 'name' | 'scheduledDate' | 'phase'> | undefined
  /** Số điểm giao (1-based) của điểm yêu cầu được đưa vào; vắng khi chưa vào chuyến hoặc điểm không còn. */
  readonly stopNumber: number | undefined
  /** `null`: kho không ghi người lập, hoặc tài khoản đã xoá. */
  readonly createdByName: string | null
  /** Vùng làm việc của yêu cầu; vắng / `null` khi máy chủ không trả. */
  readonly region?: Region | null
  /** Tổng khối lượng máy chủ trả (kg); vắng / `null` khi danh sách không có số. */
  readonly weightKg?: number | null
}

// GET /api/delivery-requirements
export async function listDeliveryRequirements(): Promise<RequirementRow[]> {
  // Màn khách hàng của kho (`WarehouseCustomersPage`) mở cả khi chưa nối máy chủ: không gọi mạng
  if (!usesBackend('trips')) throw new ApiError('NOT_SUPPORTED')
  const rows = await fetchAllPages<DeliveryRequirementApi>('/api/delivery-requirements', { size: 100 })
  return rows.map(requirementRowFromApi)
}

export type RequirementListParams = {
  page: number; size: number; search?: string; status?: string; priority?: string
  deadlineFrom?: string; deadlineTo?: string; sortBy?: string; sortDir?: 'ASC' | 'DESC'
}
export type RequirementListPage = Omit<RequirementPageApi, 'data'> & { data: RequirementRow[] }

/** URL dates are business-local calendar days; an exclusive next midnight preserves microseconds. */
export async function fetchRequirementsPage(input: RequirementListParams, signal?: AbortSignal): Promise<RequirementListPage> {
  const params = new URLSearchParams({ page: String(input.page), size: String(input.size) })
  for (const key of ['search', 'status', 'priority', 'sortBy', 'sortDir'] as const) {
    if (input[key]) params.set(key, input[key])
  }
  if (input.deadlineFrom) params.set('deadlineFrom', input.deadlineFrom + 'T00:00:00')
  if (input.deadlineTo) {
    const next = new Date(input.deadlineTo + 'T00:00:00Z')
    if (!Number.isFinite(next.getTime())) throw new ApiError('BAD_REQUEST')
    next.setUTCDate(next.getUTCDate() + 1)
    params.set('deadlineTo', next.toISOString().slice(0, 10) + 'T00:00:00')
    params.set('deadlineToExclusive', 'true')
  }
  const response = await apiFetch<RequirementPageApi>('/api/delivery-requirements?' + params, { signal })
  if (response.success !== true || !Array.isArray(response.data) || !Number.isSafeInteger(response.totalElements))
    throw new ApiError('INVALID_PAGE_RESPONSE')
  return { ...response, data: response.data.map(requirementRowFromApi) }
}

/** Whole-requirement aggregate from the detail API; unknown stays null. Never sum one page. */
export type RequirementDetailRow = Omit<RequirementRow, 'totalKg'> & { readonly totalKg: number | null }

// GET /api/delivery-requirements/{id}; package pages are an independent query.
export async function getDeliveryRequirement(id: string): Promise<RequirementDetailRow> {
  const response = await apiFetch<RequirementDetailApi>(`/api/delivery-requirements/${encodeURIComponent(id)}`)
  const totalKg = decimalOrNull(response.data.totalWeightKg)
  return { ...requirementRowFromApi(response.data), totalKg: totalKg !== null && totalKg >= 0 ? totalKg : null }
}

export async function fetchRequirementPackagesPage(id: string, page: number, size: number) {
  const result = await fetchPackages(page, size, { deliveryRequirementId: id, sortBy: 'id', sortDir: 'ASC' })
  // Fail closed if a deployed endpoint ignores pagination or returns an invalid page.
  if (result.success !== true || result.page !== page || result.size !== size ||
      !Number.isSafeInteger(result.totalElements) || result.totalElements < 0 ||
      result.totalPages !== Math.ceil(result.totalElements / size) ||
      result.last !== (page + 1 >= result.totalPages) || result.data.length > size ||
      result.data.length !== Math.max(0, Math.min(size, result.totalElements - page * size))) {
    throw new ApiError('INVALID_PAGE_RESPONSE')
  }
  return { ...result, data: result.data.map((pkg) => ({ package: packageViewFromApi(pkg), type: undefined })) }
}

/**
 * Chuyến nhận được yêu cầu: máy chủ chỉ gắn yêu cầu vào chuyến Nháp. `id` là mã số của máy chủ (đường dẫn gắn yêu cầu), `code` là mã
 * chuyến hiện trên màn. Danh sách không có điểm giao: máy chủ tự sinh hoặc gộp điểm giao khi gắn, màn không đoán trước.
 */
export type AssignableTrip = Pick<Trip, 'id' | 'name' | 'scheduledDate' | 'vehicleId'> & { readonly code: string }

// GET /api/trips?status=DRAFT
export async function fetchAssignableTrips(): Promise<AssignableTrip[]> {
  const rows = await fetchAllPages<TripDto>('/api/trips', { query: { status: 'DRAFT' }, size: 100 })
  return rows.map((dto) => {
    const row = tripRowOf(dto)
    return { id: String(dto.id), code: row.id, name: row.name, scheduledDate: row.scheduledDate, vehicleId: row.vehicleId }
  })
}

/** `tripId` là mã số của máy chủ (`AssignableTrip.id`). */
export type AssignRequirementInput = { readonly requirementId: string; readonly tripId: string }

/**
 * Gắn cả yêu cầu vào chuyến Nháp: máy chủ kiểm yêu cầu còn chờ và đã nhận đủ kiện, rồi tự sinh (hoặc gộp) điểm giao — trả điểm giao đó.
 */
// POST /api/trips/{tripId}/delivery-requirements/{requirementId}
export function assignRequirementToTrip({ requirementId, tripId }: AssignRequirementInput): Promise<TripStopApiResponse> {
  return assignBackendRequirementToTrip(tripId, requirementId).catch((error: unknown) => {
    // Older servers used INVALID_INPUT for several assignment failures, not just missing packages.
    if (error instanceof ApiError && error.code === 'INVALID_INPUT') {
      throw new ApiError('BAD_REQUEST', { status: error.status })
    }
    throw error
  })
}
