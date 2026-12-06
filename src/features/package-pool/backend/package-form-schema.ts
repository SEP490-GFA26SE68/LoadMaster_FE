import type { DefaultValues } from 'react-hook-form'
import { z } from 'zod'
import { HANDLING_CLASSES } from '@/domain/models'
import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'
import { PACKAGE_LIMITS } from '../package-limits'
import type { CargoPackage, CargoPackageInput } from './packages-api'
import { isValidOrientation } from './packing-rules-check'

/**
 * Schema, giá trị mặc định và dữ liệu gửi đi của form thêm / sửa kiện (máy chủ, `PackageFormDialog`). Tách khỏi hộp thoại để file giao
 * diện chỉ còn phần vẽ; mọi câu lỗi lấy từ từ điển qua `t`.
 */

export const NO_PACKAGE_TYPE = '__none__'

export const ORIENTATION_OPTIONS = [
  { value: 0, dimensions: 'L × W × H' },
  { value: 1, dimensions: 'L × H × W' },
  { value: 2, dimensions: 'W × L × H' },
  { value: 3, dimensions: 'W × H × L' },
  { value: 4, dimensions: 'H × L × W' },
  { value: 5, dimensions: 'H × W × L' },
] as const

/** Ô số tuỳ chọn trong khoảng [min, max] (số nguyên khi `integer`); mọi lỗi — kể cả chữ không phải số — nói đúng khoảng cho phép. */
function rangeNumber(limit: { readonly min: number; readonly max: number }, message: string, integer = false) {
  const base = z.number({ error: message }).finite(message).min(limit.min, message).max(limit.max, message)
  return (integer ? base.int(message) : base).optional()
}

/** Số không có phần lẻ viết nguyên, có thì như tỷ lệ (hai chữ số lẻ): "0" · "50.000" · "1". */
function plainNumber(format: Formatter, value: number): string {
  return Number.isInteger(value) ? format.integer(value) : format.ratio(value)
}

function hasAtMostTwoDecimals(value: number | undefined): boolean {
  if (value === undefined) return true
  const [, fraction = ''] = String(value).split('.')
  return fraction.length <= 2
}

export const createPackageSchema = (t: TFunction, format: Formatter) => {
  const limits = PACKAGE_LIMITS
  const dimension = t('sourcing.form.limits.dimension', { max: format.integer(limits.dimensionCm.max) })
  const weight = t('sourcing.form.limits.weight', { max: format.integer(limits.weightKg.max) })
  const integerRange = (limit: { readonly min: number; readonly max: number }) =>
    t('sourcing.form.limits.integerRange', { min: format.integer(limit.min), max: format.integer(limit.max) })
  const range = (limit: { readonly min: number; readonly max: number }) =>
    t('sourcing.form.limits.range', { min: plainNumber(format, limit.min), max: plainNumber(format, limit.max) })
  const dimensionField = z.number({ error: dimension }).positive(dimension).max(limits.dimensionCm.max, dimension).optional()
    .refine(hasAtMostTwoDecimals, t('sourcing.server.form.decimalScale'))
  return z
    .object({
      packageCode: z.string().trim().min(1, t('sourcing.form.packageCodeRequired')).max(100, t('sourcing.form.packageCodeMaxLength')),
      packageName: z.string().max(150),
      quantity: z.number().int().min(1).max(1000),
      packageTypeId: z.string(),
      deliveryRequirementId: z.string(),

      lengthCm: dimensionField,
      widthCm: dimensionField,
      heightCm: dimensionField,
      weightKg: z.number({ error: weight }).positive(weight).max(limits.weightKg.max, weight).refine(hasAtMostTwoDecimals, t('sourcing.server.form.decimalScale')),

      handlingClass: z.enum(HANDLING_CLASSES),
      destination: z.string().trim().min(1, t('sourcing.form.destinationRequired')).max(255, t('sourcing.form.destinationMaxLength')),
      note: z.string(),

      orientation: z.string().refine(isValidOrientation, t('sourcing.form.orientationInvalid')),
      uprightOnly: z.boolean(),
      fragilityLevel: rangeNumber(limits.fragilityLevel, integerRange(limits.fragilityLevel), true),
      stackable: z.boolean(),

      maxTopLoadKg: rangeNumber(limits.maxTopLoadKg, range(limits.maxTopLoadKg)),
      topLoadCapacityKgM2: rangeNumber(limits.topLoadCapacityKgM2, range(limits.topLoadCapacityKgM2))
        .refine(hasAtMostTwoDecimals, t('physicalData.errors.decimalScale')),
      maxLayers: rangeNumber(limits.maxLayers, integerRange(limits.maxLayers), true),
      minSupportRatio: rangeNumber(limits.minSupportRatio, range(limits.minSupportRatio)),
      priority: rangeNumber(limits.priority, integerRange(limits.priority), true),
      mustLoad: z.boolean(),
      packingGroup: z.string().max(100),
    })
    .superRefine((values, ctx) => {
      if (values.packageTypeId !== NO_PACKAGE_TYPE) return
      for (const field of ['lengthCm', 'widthCm', 'heightCm'] as const) {
        if (values[field] === undefined) {
          ctx.addIssue({ code: 'custom', path: [field], message: t('sourcing.form.dimensionsRequired') })
        }
      }
    })
}

export type PackageFormValues = z.infer<ReturnType<typeof createPackageSchema>>

export type PackageNumberField =
  | 'quantity'
  | 'lengthCm'
  | 'widthCm'
  | 'heightCm'
  | 'weightKg'
  | 'fragilityLevel'
  | 'maxTopLoadKg'
  | 'topLoadCapacityKgM2'
  | 'maxLayers'
  | 'minSupportRatio'
  | 'priority'

const DEFAULT_VALUES: PackageFormValues = {
  deliveryRequirementId: '',
  packageCode: '',
  packageName: '',
  quantity: 1,
  packageTypeId: NO_PACKAGE_TYPE,
  lengthCm: undefined,
  widthCm: undefined,
  heightCm: undefined,
  weightKg: 1,
  handlingClass: 'STANDARD',
  destination: '',
  note: '',
  orientation: '',
  uprightOnly: false,
  fragilityLevel: undefined,
  // Bộ giải tôn trọng `stackable=false` (không cho gì đè lên); `true` là trung tính — tải đè theo ô tải đè / loại kiện
  stackable: true,
  maxTopLoadKg: undefined,
  topLoadCapacityKgM2: undefined,
  maxLayers: undefined,
  minSupportRatio: undefined,
  priority: undefined,
  mustLoad: false,
  packingGroup: '',
}

/**
 * Giá trị đầu của form: kiện đang sửa, hoặc mặc định của kiện mới. Ô yêu cầu giao chỉ có ở form thêm kiện nhưng schema vẫn đòi chuỗi:
 * kiện đang sửa mang yêu cầu giao của nó (hoặc chuỗi rỗng), nếu không form chặn lưu ở một ô không hiện ra và không báo gì.
 */
export function packageFormDefaults(editPackage: CargoPackage | undefined): DefaultValues<PackageFormValues> {
  if (!editPackage) return DEFAULT_VALUES
  return {
    deliveryRequirementId: editPackage.deliveryRequirementId ?? '',
    packageCode: editPackage.packageCode ?? '',
    packageName: editPackage.packageName ?? '',
    quantity: 1,
    packageTypeId: editPackage.packageTypeId ?? NO_PACKAGE_TYPE,
    lengthCm: editPackage.lengthCm,
    widthCm: editPackage.widthCm,
    heightCm: editPackage.heightCm,
    weightKg: editPackage.weightKg,
    handlingClass: editPackage.handlingClass,
    destination: editPackage.destination ?? '',
    note: editPackage.note ?? '',
    orientation: editPackage.orientation ?? '',
    uprightOnly: editPackage.uprightOnly ?? false,
    fragilityLevel: editPackage.fragilityLevel ?? undefined,
    // Đã lưu thì giữ; máy chủ chưa có giá trị (`null`) là trung tính, không phải "không cho đè"
    stackable: editPackage.stackable ?? true,
    maxTopLoadKg: editPackage.maxTopLoadKg ?? undefined,
    topLoadCapacityKgM2: editPackage.topLoadCapacityKgM2 ?? undefined,
    maxLayers: editPackage.maxLayers ?? undefined,
    minSupportRatio: editPackage.minSupportRatio ?? undefined,
    priority: editPackage.priority ?? undefined,
    mustLoad: editPackage.mustLoad ?? false,
    packingGroup: editPackage.packingGroup ?? '',
  }
}

/**
 * Dữ liệu gửi máy chủ: có loại kiện thì không gửi kích thước (máy chủ lấy của loại kiện); sửa kiện không gửi yêu cầu giao và số lượng.
 * `PUT /api/packages/{id}` gán lại đơn của kiện theo `orderId` của thân gửi, nên sửa kiện gửi lại đúng đơn kiện đang có.
 */
export function packageInputOf(
  values: PackageFormValues,
  { isEditing, hasPackageType, orderId }: { isEditing: boolean; hasPackageType: boolean; orderId?: string },
): CargoPackageInput {
  return {
    ...(orderId ? { orderId } : {}),
    packageCode: values.packageCode.trim(),
    packageName: values.packageName.trim(),
    quantity: isEditing ? 1 : values.quantity,
    packageTypeId: values.packageTypeId === NO_PACKAGE_TYPE ? undefined : values.packageTypeId,
    ...(!isEditing ? { deliveryRequirementId: values.deliveryRequirementId } : {}),
    lengthCm: hasPackageType ? undefined : values.lengthCm,
    widthCm: hasPackageType ? undefined : values.widthCm,
    heightCm: hasPackageType ? undefined : values.heightCm,
    weightKg: values.weightKg,
    handlingClass: values.handlingClass,
    destination: values.destination.trim(),
    note: values.note,
    orientation: values.orientation.trim() || undefined,
    uprightOnly: values.uprightOnly,
    fragilityLevel: values.fragilityLevel,
    stackable: values.stackable,
    maxTopLoadKg: values.maxTopLoadKg,
    topLoadCapacityKgM2: values.topLoadCapacityKgM2 ?? null,
    maxLayers: values.maxLayers,
    minSupportRatio: values.minSupportRatio,
    priority: values.priority,
    mustLoad: values.mustLoad,
    packingGroup: values.packingGroup.trim(),
  }
}

/** Các hướng đặt đang chọn, đọc từ chuỗi "0,2" của form; giá trị lạ bị bỏ. */
export function orientationValuesOf(value: string): number[] {
  return value ? value.split(',').map(Number).filter((item) => Number.isInteger(item) && item >= 0 && item <= 5) : []
}
