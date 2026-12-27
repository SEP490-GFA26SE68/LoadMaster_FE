import { EPSILON, roundCm, roundKg } from '@/domain/geometry'
import { RESTRAINT_SITUATIONS, type LoosePackage, type PlanMetrics, type PlanReference, type PlanRestraint, type PlanStopMetrics, type RestraintSituation } from '@/domain/plan-metrics'
import { UNFIT_KINDS, UNFIT_REASONS, type PlanUnfit } from '@/types/plan-unfit'
import { finiteOf, type Decimal } from './decimal-dto'

/**
 * `planMetrics` và `unfit` của `LoadPlanDetailResponse` → kiểu của app. DTO chỉ `load-plan-dto.ts` import. Đọc chặt: thiếu một số bắt
 * buộc hay số ngoài khoảng thì không có bảng chỉ số (`null`); phần phụ (điểm giao, ổn định, tham khảo) sai dạng thì chỉ mất phần đó. Mã
 * kiện của máy chủ thành chuỗi và đứng ở chỗ mã instance của app; Planner đổi sang mã trong cảnh. Hàm thuần.
 */

type Id = number | string

type StopMetricsDto = {
  readonly stopId?: Id | null
  readonly stopName?: string | null
  readonly stopSequence?: number | null
  readonly packageCount?: number | null
  readonly volumeCm3?: Decimal | null
  readonly weightKg?: Decimal | null
  readonly startXCm?: Decimal | null
  readonly endXCm?: Decimal | null
  readonly farthestFromDoorCm?: Decimal | null
  readonly unloadOrder?: readonly Id[] | null
}

type LoosePackageDto = { readonly packageId?: Id | null; readonly tipsWhen?: readonly string[] | null; readonly slidesWhen?: readonly string[] | null }

type RestraintDto = {
  readonly looseCount?: number | null
  readonly tipCount?: number | null
  readonly slideCount?: number | null
  readonly packages?: readonly LoosePackageDto[] | null
  readonly brakingG?: Decimal | null
  readonly corneringG?: Decimal | null
  readonly friction?: Decimal | null
  readonly maxGapCm?: Decimal | null
  readonly frictionAssumed?: boolean | null
}

type ReferenceDto = {
  readonly cogXCm?: Decimal | null
  readonly cogYCm?: Decimal | null
  readonly cogZCm?: Decimal | null
  readonly frontAxleKg?: Decimal | null
  readonly rearAxleKg?: Decimal | null
}

export type PlanMetricsDto = {
  readonly usedLengthCm?: Decimal | null
  readonly usedLengthRatio?: Decimal | null
  readonly volumeFill?: Decimal | null
  readonly weightFill?: Decimal | null
  readonly packedCount?: number | null
  readonly totalCount?: number | null
  readonly stopOverlapCm?: Decimal | null
  readonly weightHeightKgcm?: Decimal | null
  readonly minSupportRatio?: Decimal | null
  readonly stops?: readonly StopMetricsDto[] | null
  readonly restraint?: RestraintDto | null
  readonly reference?: ReferenceDto | null
}

export type PlanUnfitDto = {
  readonly kind?: string | null
  readonly reasons?: readonly { readonly code?: string | null; readonly packageIds?: readonly Id[] | null }[] | null
  readonly unplacedPackageIds?: readonly Id[] | null
}

const atLeastZero = (value: Decimal | null | undefined): number | null => {
  const number = finiteOf(value)
  return number === null || number < 0 ? null : number
}

/** Tỷ lệ 0–1, nhận sai số làm tròn của máy chủ. */
const ratioOf = (value: Decimal | null | undefined): number | null => {
  const number = atLeastZero(value)
  return number === null || number > 1 + EPSILON ? null : Math.min(number, 1)
}

const countOf = (value: number | null | undefined): number | null => (Number.isSafeInteger(value) && value! >= 0 ? value! : null)

const idsOf = (ids: readonly Id[] | null | undefined): string[] => (ids ?? []).map((id) => String(id).trim()).filter((id) => id !== '')

/** Bộ giá trị đủ số thì trả nguyên bộ, thiếu một số là `null`. */
function complete<T extends Record<string, number | null>>(values: T): { [K in keyof T]: number } | null {
  return Object.values(values).some((value) => value === null) ? null : (values as { [K in keyof T]: number })
}

function stopOf(dto: StopMetricsDto): PlanStopMetrics | null {
  const numbers = complete({
    stop: countOf(dto.stopSequence), packageCount: countOf(dto.packageCount), weightKg: atLeastZero(dto.weightKg), volumeCm3: atLeastZero(dto.volumeCm3),
    startXCm: atLeastZero(dto.startXCm), endXCm: atLeastZero(dto.endXCm), farthestFromDoorCm: atLeastZero(dto.farthestFromDoorCm),
  })
  if (numbers === null || numbers.stop < 1 || numbers.endXCm < numbers.startXCm) return null
  const unloadOrder = idsOf(dto.unloadOrder)
  return {
    ...numbers, weightKg: roundKg(numbers.weightKg), startXCm: roundCm(numbers.startXCm), endXCm: roundCm(numbers.endXCm),
    farthestFromDoorCm: roundCm(numbers.farthestFromDoorCm), unloadOrder: unloadOrder.length > 0 ? unloadOrder : null,
  }
}

const situationsOf = (codes: readonly string[] | null | undefined): RestraintSituation[] => RESTRAINT_SITUATIONS.filter((situation) => codes?.includes(situation) === true)

function looseOf(dto: LoosePackageDto): LoosePackage[] {
  const [id] = idsOf(dto.packageId === null || dto.packageId === undefined ? [] : [dto.packageId])
  const [tipsWhen, slidesWhen] = [situationsOf(dto.tipsWhen), situationsOf(dto.slidesWhen)]
  return id === undefined || tipsWhen.length + slidesWhen.length === 0 ? [] : [{ packageInstanceId: id, tipsWhen, slidesWhen }]
}

function restraintOf(dto: RestraintDto | null | undefined): PlanRestraint | null {
  if (!dto) return null
  const numbers = complete({
    looseCount: countOf(dto.looseCount), tipCount: countOf(dto.tipCount), slideCount: countOf(dto.slideCount), brakingG: atLeastZero(dto.brakingG),
    corneringG: atLeastZero(dto.corneringG), friction: atLeastZero(dto.friction), maxGapCm: atLeastZero(dto.maxGapCm),
  })
  return numbers === null ? null : { ...numbers, packages: (dto.packages ?? []).flatMap(looseOf), frictionAssumed: dto.frictionAssumed !== false }
}

function referenceOf(dto: ReferenceDto | null | undefined): PlanReference {
  const center = complete({ x: finiteOf(dto?.cogXCm), y: finiteOf(dto?.cogYCm), z: finiteOf(dto?.cogZCm) })
  return { centerOfGravityCm: center, frontAxleKg: finiteOf(dto?.frontAxleKg), rearAxleKg: finiteOf(dto?.rearAxleKg) }
}

export function serverPlanMetricsOf(dto: PlanMetricsDto | null | undefined): PlanMetrics | null {
  if (!dto) return null
  const numbers = complete({
    usedLengthCm: atLeastZero(dto.usedLengthCm), usedLengthRatio: ratioOf(dto.usedLengthRatio), volumeFill: ratioOf(dto.volumeFill),
    packedCount: countOf(dto.packedCount), totalCount: countOf(dto.totalCount), stopOverlapCm: atLeastZero(dto.stopOverlapCm),
    weightHeightKgCm: atLeastZero(dto.weightHeightKgcm), minSupportRatio: ratioOf(dto.minSupportRatio),
  })
  if (numbers === null || numbers.packedCount > numbers.totalCount) return null
  return {
    ...numbers,
    weightFill: ratioOf(dto.weightFill),
    stops: (dto.stops ?? []).flatMap((stop) => stopOf(stop) ?? []).sort((a, b) => a.stop - b.stop),
    restraint: restraintOf(dto.restraint),
    reference: referenceOf(dto.reference),
  }
}

/** Loại kết luận lạ thì bỏ cả phần (màn vẫn nói số kiện chưa xếp); lý do lạ thì bỏ riêng lý do đó. */
export function planUnfitOf(dto: PlanUnfitDto | null | undefined): PlanUnfit | null {
  const kind = UNFIT_KINDS.find((item) => item === dto?.kind)
  if (!dto || kind === undefined) return null
  const reasons = (dto.reasons ?? []).flatMap((reason) => {
    const code = UNFIT_REASONS.find((item) => item === reason.code)
    return code === undefined ? [] : [{ code, packageIds: idsOf(reason.packageIds) }]
  })
  return { kind, reasons, unplacedPackageIds: idsOf(dto.unplacedPackageIds) }
}
