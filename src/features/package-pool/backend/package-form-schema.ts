import type { DefaultValues } from 'react-hook-form'
import { z } from 'zod'
import { HANDLING_CLASSES } from '@/domain/models'
import { createFormatter, type Formatter } from '@/lib/format'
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

function hasAtMostDecimals(value: number | undefined, digits: number): boolean {
  if (value === undefined) return true
  const [mantissa = '', exponent = '0'] = String(value).toLowerCase().split('e')
  const fraction = (mantissa.split('.')[1] ?? '').length
  return fraction - Number(exponent) <= digits
}
const hasAtMostTwoDecimals = (value: number | undefined) => hasAtMostDecimals(value, 2)

export function createPackageSchema(t: TFunction, isEditing = false, format: Formatter = createFormatter('vi-VN')) {
  const optionalNumber = z.number({ error: t('sourcing.form.numberInvalid') }).finite().optional()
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
      packageName: z.string().max(150, t('sourcing.form.textTooLong')),
      quantity: z.number({ error: t('sourcing.form.quantityRange') }).int(t('sourcing.form.quantityRange')).min(1, t('sourcing.form.quantityRange')).max(1000, t('sourcing.form.quantityRange')),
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
      uprightOnly: z.boolean().nullable(),
      fragilityLevel: rangeNumber(limits.fragilityLevel, integerRange(limits.fragilityLevel), true),
      stackable: z.boolean().nullable(),

      maxTopLoadKg: rangeNumber(limits.maxTopLoadKg, range(limits.maxTopLoadKg)).refine(hasAtMostTwoDecimals, t('sourcing.server.form.decimalScale')),
      topLoadCapacityKgM2: optionalNumber
        .refine((value) => value === undefined || value >= 0, t('physicalData.errors.nonNegative'))
        .refine((value) => value === undefined || value <= limits.topLoadCapacityKgM2.max, range(limits.topLoadCapacityKgM2))
        .refine(hasAtMostTwoDecimals, t('physicalData.errors.decimalScale')),
      maxLayers: rangeNumber(limits.maxLayers, integerRange(limits.maxLayers), true),
      minSupportRatio: rangeNumber(limits.minSupportRatio, range(limits.minSupportRatio)).refine((value) => hasAtMostDecimals(value, 4), t('sourcing.form.supportRange')),
      priority: rangeNumber(limits.priority, integerRange(limits.priority), true),
      mustLoad: z.boolean().nullable(),
      packingGroup: z.string().max(100, t('sourcing.form.textTooLong')),
    })
    .superRefine((values, ctx) => {
      if (!isEditing && !values.deliveryRequirementId.trim()) {
        ctx.addIssue({ code: 'custom', path: ['deliveryRequirementId'], message: t('sourcing.server.form.requirementRequired') })
      }
      if (values.quantity > 1 && values.packageCode.length + 1 + Math.max(3, String(values.quantity).length) > 100) {
        ctx.addIssue({ code: 'custom', path: ['packageCode'], message: t('sourcing.form.generatedCodeTooLong') })
      }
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
  uprightOnly: null,
  fragilityLevel: undefined,
  stackable: null,
  maxTopLoadKg: undefined,
  topLoadCapacityKgM2: undefined,
  maxLayers: undefined,
  minSupportRatio: undefined,
  priority: undefined,
  mustLoad: null,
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
    uprightOnly: editPackage.uprightOnly ?? null,
    fragilityLevel: editPackage.fragilityLevel ?? undefined,
    stackable: editPackage.stackable ?? null,
    maxTopLoadKg: editPackage.maxTopLoadKg ?? undefined,
    topLoadCapacityKgM2: editPackage.topLoadCapacityKgM2 ?? undefined,
    maxLayers: editPackage.maxLayers ?? undefined,
    minSupportRatio: editPackage.minSupportRatio ?? undefined,
    priority: editPackage.priority ?? undefined,
    mustLoad: editPackage.mustLoad ?? null,
    packingGroup: editPackage.packingGroup ?? '',
  }
}

/**
 * Dữ liệu gửi máy chủ: có loại kiện thì không gửi kích thước (máy chủ lấy của loại kiện); sửa kiện không gửi yêu cầu giao và số lượng.
 * `PUT /api/packages/{id}` gán lại đơn của kiện theo `orderId` của thân gửi, nên sửa kiện gửi lại đúng đơn kiện đang có.
 */
export function packageInputOf(
  values: PackageFormValues,
  { isEditing, hasPackageType, orderId, editPackage, dirtyFields }: { isEditing: boolean; hasPackageType: boolean; orderId?: string; editPackage?: CargoPackage; dirtyFields?: Partial<Record<keyof PackageFormValues, boolean>> },
): CargoPackageInput {
  return {
    ...(orderId ? { orderId } : {}),
    ...(isEditing && editPackage ? { clearFields: packingClearFields(values, editPackage, dirtyFields ?? {}) } : {}),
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

/** Profile IDs are distinct from the solver rotation IDs. */
const SYMBOLIC_ORIENTATIONS = ['LWH', 'LHW', 'WLH', 'WHL', 'HLW', 'HWL'] as const
export function orientationValuesOf(value: string): number[] {
  if (!value.trim()) return []
  return [...new Set(value.split(',').map((item) => {
    const token = item.trim().toUpperCase()
    return /^[0-5]$/.test(token) ? Number(token) : SYMBOLIC_ORIENTATIONS.findIndex((name) => name === token)
  }).filter((item) => item >= 0))]
}

export const PACKING_FIELDS = ['orientation', 'uprightOnly', 'fragilityLevel', 'stackable', 'maxTopLoadKg',
  'topLoadCapacityKgM2', 'maxLayers', 'minSupportRatio', 'priority', 'mustLoad', 'packingGroup'] as const

/** Only edited controls with an existing saved value can request clearing. */
export function packingClearFields(values: PackageFormValues, saved: CargoPackage,
  dirtyFields: Partial<Record<keyof PackageFormValues, boolean>>): (typeof PACKING_FIELDS)[number][] {
  return PACKING_FIELDS.filter((field) => {
    const value = values[field]
    const blank = value == null || (typeof value === 'string' && value.trim() === '')
    return dirtyFields[field] === true && saved[field] != null && blank
  })
}
