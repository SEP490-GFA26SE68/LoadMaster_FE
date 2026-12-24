import { HANDLING_CLASSES, type HandlingClass } from '@/domain/models'
import { parsePackagingKind, type PackagingKind } from './packaging-kind'

/**
 * Bốn điều máy chủ nói về một kiện ngoài hình học: loại hàng, dễ vỡ, giữ thẳng đứng, bao bì đã khai. Phương án của Planner, phiên xếp của
 * kho và phương án kho đã xếp của tài xế trả cùng bốn trường này. Chỉ dùng cho hình và chữ của kiện, không vào luật xếp nào.
 */
export type CargoTraitsDto = {
  readonly handlingClass?: string | null | undefined
  /** Máy chủ chỉ trả khi đúng (`true`). */
  readonly fragile?: boolean | null | undefined
  readonly keepUpright?: boolean | null | undefined
  readonly packagingKind?: string | null | undefined
}

/** Trường nào máy chủ không nói (máy chủ cũ, `null`, mã lạ) thì vắng: app không đoán. */
export type CargoTraits = {
  readonly handlingClass?: HandlingClass
  readonly fragile?: true
  readonly keepUpright?: true
  readonly packagingKind?: PackagingKind
}

const HANDLING_CLASS_SET: ReadonlySet<string> = new Set(HANDLING_CLASSES)

/** Đọc loại hàng từ dữ liệu ngoài: mã lạ, trống hay vắng là `undefined`. */
function parseHandlingClass(value: unknown): HandlingClass | undefined {
  return typeof value === 'string' && HANDLING_CLASS_SET.has(value) ? (value as HandlingClass) : undefined
}

/** Đọc bốn trường từ DTO của máy chủ. Đọc lại một kiện đã đọc thì được đúng bốn trường đó, nên cũng dùng để chép giữa các kiểu của app. */
export function cargoTraitsOf(dto: CargoTraitsDto): CargoTraits {
  const handlingClass = parseHandlingClass(dto.handlingClass)
  const packagingKind = parsePackagingKind(dto.packagingKind)
  return {
    ...(handlingClass ? { handlingClass } : {}),
    ...(dto.fragile === true ? { fragile: true } : {}),
    ...(dto.keepUpright === true ? { keepUpright: true } : {}),
    ...(packagingKind ? { packagingKind } : {}),
  }
}
