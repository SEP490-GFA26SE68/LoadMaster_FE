import { roundCm, roundKg } from '@/domain/geometry'
import { PLAN_OBJECTIVES, type PlanLabel, type PlanObjective } from '@/domain/models'
import { ApiError } from '@/lib/api-client'
import { isoFromBackend } from '@/lib/backend-time'

import { dataWarningsOf, type DataWarning, type DataWarningDto } from './data-warnings'
import { elapsedMsOf, jobProgressOf, type JobProgress, type JobProgressDto } from './job-progress-dto'
export type { JobProgress, JobStage } from './job-progress-dto'
import { placementWhyOf, planScoreOf, type PlacementWhy, type PlacementWhyDto, type PlanScore, type PlanScoreDto } from './plan-score-dto'

/**
 * DTO tối ưu xếp hàng của backend (`LoadingOptimizationController`, `LoadPlanController`) và phép đổi sang kiểu của app. Chỉ lớp `-api.ts`
 * của tối ưu và của Planner import file này. Toạ độ, kích thước là **cm**, khối lượng kg, tỷ lệ sử dụng 0..1 (app đổi sang %). Hàm thuần.
 *
 * Hợp đồng đích (đang được sửa ở backend, 05/11/2026): trạng thái job là phong bì `ApiResponse` camelCase; mỗi lần chạy ra ba phương án
 * cùng job, mỗi phương án có `objective` và `candidateLabel` (`A`, `B`, `C`; phương án cũ `null`). Trường nào máy chủ chưa trả thì vắng.
 */

/** BigDecimal của Jackson: số, hoặc chuỗi khi máy chủ ghi BigDecimal bằng chuỗi. */
type Decimal = number | string

/** `POST /api/trips/{tripId}/optimize-loading` (202). */
export type OptimizationStartDto = {
  readonly jobId: string
  readonly tripId?: number | null
  readonly subscriptionTier?: string | null
  /** Số kiện đã ghim lần chạy giữ nguyên (0 khi không giữ ghim); máy chủ cũ không trả. */
  readonly pinnedCount?: number | null
}

/** `GET /api/trips/optimization-jobs/{jobId}`. */
export type OptimizationJobDto = {
  readonly id?: number | null
  readonly jobId: string
  readonly tripId?: number | null
  readonly objective?: string | null
  readonly timeLimitSec?: number | null
  readonly status: string
  readonly computationMs?: number | null
  readonly createdAt?: string | null
  readonly packedPlanCount?: number | null
  /** Số kiện đã ghim lần chạy giữ nguyên; máy chủ cũ không trả. */
  readonly pinnedCount?: number | null
  /** Thuật toán của lần chạy — hạng của gói (`EP_DBLF`, `EP_DBLF_GA`, `EP_DBLF_GA_AI`); máy chủ cũ không trả. */
  readonly runAlgorithm?: string | null
  /** Cảnh báo dữ liệu đầu vào (kiện thiếu σ, kiện chưa có loại kiện); máy chủ cũ không trả. */
  readonly dataWarnings?: readonly DataWarningDto[] | null
  /** Thời gian đã chạy của job đang chạy; vắng khi chưa bắt đầu, đã xong, hoặc máy chủ cũ. */
  readonly elapsedMs?: number | null
  /** Tiến trình của dịch vụ tối ưu; vắng khi chưa báo gì hoặc máy chủ cũ. */
  readonly progress?: JobProgressDto | null
  /** Lần chạy lại với hạt giống mới (`{ rerun: true }`); vắng là lần chạy thường. */
  readonly rerun?: boolean | null
  /** Xe nhỏ hơn liền trước cũng xếp đủ (lớp 3 của gợi ý xe, gói Toàn diện AI); vắng / `null` khi không có hoặc máy chủ cũ. */
  readonly smallerVehicle?: SmallerVehicleDto | null
}

type SmallerVehicleDto = {
  readonly vehicleId?: string | number | null
  readonly vehicleName?: string | null
  readonly licensePlate?: string | null
  readonly placed?: number | null
  readonly total?: number | null
}

/** Xe nhỏ hơn mà job đã xếp thử đủ: tên theo quy ước "Tên · biển số", số kiện xếp được / tổng. */
export type SmallerVehicle = {
  readonly vehicleId: string
  readonly name: string
  readonly placed: number
  readonly total: number
}

/** Đọc chặt: thiếu mã xe, tên, hay số kiện không phải số nguyên không âm (xếp được vượt tổng) thì `null` — không có khối gợi ý. */
function smallerVehicleOf(dto: SmallerVehicleDto | null | undefined): SmallerVehicle | null {
  if (!dto || dto.vehicleId == null || String(dto.vehicleId).trim() === '') return null
  const name = [dto.vehicleName?.trim(), dto.licensePlate?.trim()].filter((part) => part !== undefined && part !== '').join(' · ')
  const { placed, total } = dto
  if (name === '' || !Number.isSafeInteger(placed) || !Number.isSafeInteger(total)) return null
  if (placed! < 0 || total! <= 0 || placed! > total!) return null
  return { vehicleId: String(dto.vehicleId), name, placed: placed!, total: total! }
}

/** Kèm lý do đặt và số đo (`PlacementWhyDto`) khi dịch vụ tối ưu chấm điểm J. */
export type PlacementDto = PlacementWhyDto & {
  readonly id: number
  readonly packageId: number
  readonly packageCode?: string | null
  readonly trackingBarcode?: string | null
  readonly weightKg?: Decimal | null
  readonly posX: Decimal
  readonly posY: Decimal
  readonly posZ: Decimal
  readonly packedLength: Decimal
  readonly packedWidth: Decimal
  readonly packedHeight: Decimal
  readonly rotationType?: number | null
  readonly stepSequence?: number | null
  readonly pinned?: boolean | null
  readonly stopId?: number | null
  readonly stopName?: string | null
  readonly stopSequence?: number | null
  /** Mã hướng (0..5) kiện được nhận khi chỉnh tay theo loại kiện; máy chủ cũ không trả. */
  readonly allowedRotations?: readonly number[] | null
}

export type UnplacedDto = {
  readonly packageId: number
  readonly packageCode?: string | null
  readonly trackingBarcode?: string | null
  readonly reason?: string | null
  /** Mã ràng buộc cứng khi `reason` là `CONSTRAINT_VIOLATED`; máy chủ cũ không trả. */
  readonly violatedConstraints?: readonly string[] | null
  /** Kích thước (cm) và khối lượng (kg) của kiện; máy chủ cũ không trả. */
  readonly lengthCm?: Decimal | null
  readonly widthCm?: Decimal | null
  readonly heightCm?: Decimal | null
  readonly weightKg?: Decimal | null
}

/** `StopZoneResponse`: vùng theo điểm giao dọc trục X, cm. */
export type StopZoneDto = {
  readonly id: string
  readonly stopId?: number | null
  readonly stopSequence?: number | null
  readonly startXCm?: Decimal | null
  readonly endXCm?: Decimal | null
  readonly volumeRatio?: Decimal | null
}

/** `LoadPlanDetailResponse`. */
export type LoadPlanDto = {
  readonly id: number
  readonly tripId: number
  /** Xe của lần chạy tối ưu; máy chủ cũ không trả, phương án cũ không suy ra được xe thì `null`. */
  readonly vehicleId?: number | null
  readonly jobUuid?: string | null
  readonly objective?: string | null
  /** Hợp đồng đích: `A` · `B` · `C` theo mục tiêu; phương án cũ `null`. */
  readonly candidateLabel?: string | null
  /** Hồ sơ ưu tiên của ứng viên (`A`, `B`, `C`); vắng khi máy chủ chưa chấm điểm J. */
  readonly candidateProfile?: string | null
  /** Ứng viên đứng trước có cùng hệt cách xếp (`A`, `B`). */
  readonly duplicateOf?: string | null
  /** Điểm J kèm phân rã; vắng khi cờ `PLAN_SCORE_J` của máy chủ tắt. */
  readonly planScore?: PlanScoreDto | null
  /** Thuật toán đã tạo ra phương án (`EP_DBLF`, `GA`, `SA`, `EP_LUMO_R1_1`, `LUMO_R1`…); phương án cũ: thuật toán của lần chạy. */
  readonly algorithmName?: string | null
  /** Thuật toán của lần chạy — hạng của gói; máy chủ cũ không trả. */
  readonly runAlgorithm?: string | null
  readonly computationMs?: number | null
  readonly planName?: string | null
  readonly version?: number | null
  readonly packedItemsCount?: number | null
  readonly volumeUtilization?: Decimal | null
  readonly weightUtilization?: Decimal | null
  readonly approved?: boolean | null
  readonly approvedByName?: string | null
  readonly cogX?: Decimal | null
  readonly cogY?: Decimal | null
  readonly cogZ?: Decimal | null
  readonly frontAxleLoad?: Decimal | null
  readonly rearAxleLoad?: Decimal | null
  readonly rehandlingCount?: number | null
  /** Bản duyệt dựng từ bản chỉnh tay (`POST /api/load-plans/{id}/approve-edits`). */
  readonly manuallyEdited?: boolean | null
  /** Hàng, xe hoặc điểm giao của chuyến đã đổi sau khi tối ưu: không duyệt được. */
  readonly stale?: boolean | null
  readonly placements?: readonly PlacementDto[] | null
  readonly unplaced?: readonly UnplacedDto[] | null
  /** Vùng theo điểm giao; máy chủ chỉ trả khi vùng dựng lại cho ra đúng `rehandlingCount` đã lưu. */
  readonly stopZones?: readonly StopZoneDto[] | null
}

/** `TripLoadPlansResponse`: cũ trước mới sau. */
export type TripLoadPlansDto = {
  readonly tripId: number
  readonly approvedPlanId?: number | null
  readonly plans?: readonly LoadPlanDto[] | null
}

/** Trạng thái job của dịch vụ tối ưu. `SUCCESS` (tên cũ) đọc là `COMPLETED`, `TIMEOUT` đọc là `FAILED`. */
export const JOB_STATUSES = ['PENDING', 'QUEUED', 'RUNNING', 'COMPLETED', 'SUCCESS', 'PARTIAL', 'NO_SOLUTION', 'TIMEOUT', 'FAILED', 'CANCELLED'] as const
export type JobStatus = (typeof JOB_STATUSES)[number]

/** Job đã kết thúc: có phương án (`COMPLETED`, `PARTIAL`) hoặc không (`NO_SOLUTION`, `FAILED` — máy chủ không trừ credit). */
export const FINISHED_JOB_STATUSES: ReadonlySet<JobStatus> = new Set(['COMPLETED', 'SUCCESS', 'PARTIAL', 'NO_SOLUTION', 'TIMEOUT', 'FAILED', 'CANCELLED'])

export type OptimizationJob = {
  readonly jobId: string
  readonly status: JobStatus
  readonly finished: boolean
  /** Số phương án đã lưu; vắng khi máy chủ chưa trả. */
  readonly packedPlanCount: number | null
  /** Số kiện đã ghim lần chạy giữ nguyên; `null` khi máy chủ không trả. */
  readonly pinnedCount: number | null
  readonly computationMs: number | null
  readonly createdAt: string | null
  /** Thuật toán của lần chạy (hạng của gói); `null` khi máy chủ không trả. */
  readonly runAlgorithm: string | null
  /** Cảnh báo dữ liệu đã lọc mã lạ; rỗng khi không có hoặc máy chủ không trả. */
  readonly dataWarnings: readonly DataWarning[]
  /** Giới hạn thời gian tính của lần chạy, giây; vắng / `null` khi máy chủ không trả. */
  readonly timeLimitSec?: number | null
  /** Thời gian đã chạy máy chủ báo ở lần đọc này; vắng / `null` khi máy chủ không trả (chưa chạy, đã xong, máy chủ cũ). */
  readonly elapsedMs?: number | null
  /** Tiến trình của dịch vụ tối ưu; vắng / `null` khi máy chủ không báo gì. */
  readonly progress?: JobProgress | null
  /** Lần chạy lại với hạt giống mới; vắng / `false` là lần chạy thường (máy chủ cũ không trả). */
  readonly rerun?: boolean
  /** Xe nhỏ hơn cũng xếp đủ (gói Toàn diện AI); vắng / `null` khi không có. Job không lưu phương án trên xe đó. */
  readonly smallerVehicle?: SmallerVehicle | null
}

export type LoadPlacement = {
  readonly id: string
  readonly packageId: string
  /** Mã của kiện (mã của bên gửi, không có thì mã vạch, không có nữa thì mã số). */
  readonly code: string
  readonly weightKg: number
  readonly x: number
  readonly y: number
  readonly z: number
  /** Kích thước đã áp hướng xoay, cm. */
  readonly lengthCm: number
  readonly widthCm: number
  readonly heightCm: number
  readonly rotationType: number | null
  readonly step: number
  readonly pinned: boolean
  readonly stopId: string | null
  readonly stopSequence: number | null
  /**
   * Mã `rotation_type` kiện được nhận khi chỉnh tay (theo loại kiện, như dịch vụ tối ưu đọc), gồm hướng đang xếp; vắng khi máy chủ
   * không trả — chỉnh tay giữ nguyên hướng.
   */
  readonly allowedRotations?: readonly number[]
  /** Lý do đặt và số đo của máy chủ; vắng khi máy chủ không trả gì. */
  readonly why?: PlacementWhy
}

export type LoadUnplaced = {
  readonly packageId: string
  readonly code: string
  readonly reason: string | null
  /** Mã ràng buộc cứng do solver ghi; vắng khi máy chủ không trả. */
  readonly violatedConstraints?: readonly string[]
  /** Kích thước cm và khối lượng kg của kiện; `null` khi máy chủ không trả. */
  readonly size: { readonly lengthCm: number; readonly widthCm: number; readonly heightCm: number } | null
  readonly weightKg: number | null
}

/** Vùng theo điểm giao của phương án (cm), theo thứ tự điểm giao của máy chủ. */
export type LoadStopZone = {
  readonly id: string
  readonly stopId: string | null
  readonly stopSequence: number | null
  readonly startXCm: number
  readonly endXCm: number
}

/** Một phương án của máy chủ. Số máy chủ không trả là `null` — màn bỏ phần đó, không vẽ 0. */
export type LoadPlan = {
  readonly id: string
  readonly tripId: string
  /** Mã số xe mà phương án được tính cho; vắng / `null` là không biết (Planner coi như xe hiện tại của chuyến). */
  readonly vehicleId?: string | null
  readonly jobId: string | null
  readonly objective: PlanObjective | null
  readonly label: PlanLabel | null
  /** Thuật toán đã tạo ra phương án; `runAlgorithm` là thuật toán của lần chạy (hạng của gói). */
  readonly algorithmName: string | null
  readonly runAlgorithm: string | null
  readonly computationMs: number | null
  readonly name: string | null
  readonly volumePercent: number | null
  readonly payloadPercent: number | null
  readonly approved: boolean
  readonly approvedByName: string | null
  readonly centerOfGravityCm: { readonly x: number; readonly y: number; readonly z: number } | null
  readonly frontAxleLoadKg: number | null
  readonly rearAxleLoadKg: number | null
  readonly rehandlingCount: number | null
  readonly manuallyEdited: boolean
  readonly stale: boolean
  readonly placements: readonly LoadPlacement[]
  readonly unplaced: readonly LoadUnplaced[]
  /** `null` khi máy chủ không trả vùng (hoặc trả vùng thiếu mốc): Planner không có dải vùng, không đếm dỡ-xếp lại. */
  readonly stopZones: readonly LoadStopZone[] | null
  /** Điểm J theo hồ sơ của chính ứng viên; vắng khi máy chủ không chấm. */
  readonly score?: PlanScore
  /** Ứng viên đứng trước có cùng hệt cách xếp; vắng khi không trùng. */
  readonly duplicateOf?: PlanLabel
}

export type TripLoadPlans = { readonly approvedPlanId: string | null; readonly plans: readonly LoadPlan[] }

const LABELS: readonly PlanLabel[] = ['A', 'B', 'C']

function numberOf(value: Decimal | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function requiredNumber(value: Decimal | null | undefined): number {
  const number = numberOf(value)
  if (number === null) throw new ApiError('SERVER_ERROR')
  return number
}

const percentOf = (ratio: Decimal | null | undefined) => {
  const value = numberOf(ratio)
  return value === null ? null : value * 100
}

export function jobStatusOf(value: string): JobStatus {
  const status = JOB_STATUSES.find((item) => item === value)
  if (status === undefined) throw new ApiError('SERVER_ERROR')
  return status
}

export function optimizationJobOf(dto: OptimizationJobDto): OptimizationJob {
  const status = jobStatusOf(dto.status)
  return {
    jobId: dto.jobId,
    status,
    finished: FINISHED_JOB_STATUSES.has(status),
    packedPlanCount: dto.packedPlanCount ?? null,
    pinnedCount: dto.pinnedCount ?? null,
    computationMs: dto.computationMs ?? null,
    createdAt: dto.createdAt ? isoFromBackend(dto.createdAt) : null,
    runAlgorithm: dto.runAlgorithm?.trim() || null,
    dataWarnings: dataWarningsOf(dto.dataWarnings),
    timeLimitSec: typeof dto.timeLimitSec === 'number' && dto.timeLimitSec > 0 ? dto.timeLimitSec : null,
    elapsedMs: elapsedMsOf(dto.elapsedMs),
    progress: jobProgressOf(dto.progress),
    rerun: dto.rerun === true,
    smallerVehicle: smallerVehicleOf(dto.smallerVehicle),
  }
}

const codeOf = (dto: { packageId: number; packageCode?: string | null; trackingBarcode?: string | null }) =>
  dto.packageCode?.trim() || dto.trackingBarcode?.trim() || String(dto.packageId)

function placementOf(dto: PlacementDto): LoadPlacement {
  const why = placementWhyOf(dto)
  return {
    id: String(dto.id),
    packageId: String(dto.packageId),
    code: codeOf(dto),
    weightKg: roundKg(numberOf(dto.weightKg) ?? 0),
    x: roundCm(requiredNumber(dto.posX)),
    y: roundCm(requiredNumber(dto.posY)),
    z: roundCm(requiredNumber(dto.posZ)),
    lengthCm: roundCm(requiredNumber(dto.packedLength)),
    widthCm: roundCm(requiredNumber(dto.packedWidth)),
    heightCm: roundCm(requiredNumber(dto.packedHeight)),
    rotationType: dto.rotationType ?? null,
    step: dto.stepSequence ?? 0,
    pinned: dto.pinned === true,
    stopId: dto.stopId === null || dto.stopId === undefined ? null : String(dto.stopId),
    stopSequence: dto.stopSequence ?? null,
    ...(dto.allowedRotations
      ? { allowedRotations: dto.allowedRotations.filter((code) => Number.isInteger(code) && code >= 0 && code <= 5) }
      : {}),
    ...(why ? { why } : {}),
  }
}

function unplacedOf(dto: UnplacedDto): LoadUnplaced {
  const [lengthCm, widthCm, heightCm] = [numberOf(dto.lengthCm), numberOf(dto.widthCm), numberOf(dto.heightCm)]
  const weightKg = numberOf(dto.weightKg)
  const violatedConstraints = [...new Set((dto.violatedConstraints ?? []).map((code) => code.trim()).filter(Boolean))]
  return {
    packageId: String(dto.packageId),
    code: codeOf(dto),
    reason: dto.reason ?? null,
    ...(violatedConstraints.length > 0 ? { violatedConstraints } : {}),
    size: lengthCm === null || widthCm === null || heightCm === null
      ? null
      : { lengthCm: roundCm(lengthCm), widthCm: roundCm(widthCm), heightCm: roundCm(heightCm) },
    weightKg: weightKg === null ? null : roundKg(weightKg),
  }
}

/** Vùng thiếu mốc hay không gắn được với điểm giao nào thì bỏ cả bộ vùng: không vẽ nửa bộ. */
function stopZonesOf(dtos: readonly StopZoneDto[] | null | undefined): LoadStopZone[] | null {
  if (!dtos || dtos.length === 0) return null
  const zones: LoadStopZone[] = []
  for (const dto of dtos) {
    const [startXCm, endXCm] = [numberOf(dto.startXCm), numberOf(dto.endXCm)]
    const stopId = dto.stopId === null || dto.stopId === undefined ? null : String(dto.stopId)
    const stopSequence = dto.stopSequence ?? null
    if (startXCm === null || endXCm === null || endXCm < startXCm || (stopId === null && stopSequence === null)) return null
    zones.push({ id: String(dto.id), stopId, stopSequence, startXCm: roundCm(startXCm), endXCm: roundCm(endXCm) })
  }
  return zones
}

export function loadPlanOf(dto: LoadPlanDto): LoadPlan {
  const objective = PLAN_OBJECTIVES.find((item) => item === dto.objective) ?? null
  const label = LABELS.find((item) => item === dto.candidateLabel) ?? null
  const duplicateOf = LABELS.find((item) => item === dto.duplicateOf && item !== label)
  const score = planScoreOf(dto.planScore, dto.candidateProfile, label)
  const [x, y, z] = [numberOf(dto.cogX), numberOf(dto.cogY), numberOf(dto.cogZ)]
  return {
    id: String(dto.id),
    tripId: String(dto.tripId),
    vehicleId: dto.vehicleId == null ? null : String(dto.vehicleId),
    jobId: dto.jobUuid ?? null,
    objective,
    label,
    algorithmName: dto.algorithmName?.trim() || null,
    runAlgorithm: dto.runAlgorithm?.trim() || null,
    computationMs: dto.computationMs ?? null,
    name: dto.planName?.trim() || null,
    volumePercent: percentOf(dto.volumeUtilization),
    payloadPercent: percentOf(dto.weightUtilization),
    approved: dto.approved === true,
    approvedByName: dto.approvedByName?.trim() || null,
    centerOfGravityCm: x === null || y === null || z === null ? null : { x, y, z },
    frontAxleLoadKg: numberOf(dto.frontAxleLoad),
    rearAxleLoadKg: numberOf(dto.rearAxleLoad),
    rehandlingCount: dto.rehandlingCount ?? null,
    manuallyEdited: dto.manuallyEdited === true,
    stale: dto.stale === true,
    placements: (dto.placements ?? []).map(placementOf),
    unplaced: (dto.unplaced ?? []).map(unplacedOf),
    stopZones: stopZonesOf(dto.stopZones),
    ...(score === null ? {} : { score }),
    ...(duplicateOf === undefined ? {} : { duplicateOf }),
  }
}

/** Phương án của một lần chạy theo thứ tự A · B · C; phương án không có nhãn đứng sau, giữ thứ tự máy chủ trả. */
export function sortCandidates(plans: readonly LoadPlan[]): LoadPlan[] {
  const rank = (plan: LoadPlan) => (plan.label === null ? LABELS.length : LABELS.indexOf(plan.label))
  return plans.map((plan, index) => ({ plan, index })).sort((a, b) => rank(a.plan) - rank(b.plan) || a.index - b.index).map(({ plan }) => plan)
}

export function tripLoadPlansOf(dto: TripLoadPlansDto): TripLoadPlans {
  return {
    approvedPlanId: dto.approvedPlanId === null || dto.approvedPlanId === undefined ? null : String(dto.approvedPlanId),
    plans: (dto.plans ?? []).map(loadPlanOf),
  }
}
