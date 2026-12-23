import type { DefaultValues } from 'react-hook-form'
import { z } from 'zod'
import { HANDLING_CLASSES } from '@/domain/models'
import { createFormatter, type Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'
import { PACKAGING_KINDS } from '@/types/packaging-kind'
import { FRAGILE_LEVEL_MIN, PACKAGE_LIMITS } from '../package-limits'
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

function hasAtMostTwoDecimals(value: number | undefined): boolean {
  if (value === undefined) return true
  const [mantissa = '', exponent = '0'] = String(value).toLowerCase().split('e')
  const fraction = (mantissa.split('.')[1] ?? '').length
  return fraction - Number(exponent) <= 2
}

export function createPackageSchema(t: TFunction, isEditing = false, format: Formatter = createFormatter('vi-VN')) {
  const limits = PACKAGE_LIMITS
  const dimension = t('sourcing.form.limits.dimension', { max: format.integer(limits.dimensionCm.max) })
  const weight = t('sourcing.form.limits.weight', { max: format.integer(limits.weightKg.max) })
  const topLoad = t('sourcing.form.limits.range', { min: format.integer(limits.maxTopLoadKg.min), max: format.integer(limits.maxTopLoadKg.max) })
  const dimensionField = z.number({ error: dimension }).positive(dimension).max(limits.dimensionCm.max, dimension).optional()
    .refine(hasAtMostTwoDecimals, t('sourcing.server.form.decimalScale'))
  return z
    .object({
      packageCode: z.string().trim().max(100, t('sourcing.form.packageCodeMaxLength')),
      packageName: z.string().max(150, t('sourcing.form.textTooLong')),
      quantity: z.number({ error: t('sourcing.form.quantityRange') }).int(t('sourcing.form.quantityRange')).min(1, t('sourcing.form.quantityRange')).max(1000, t('sourcing.form.quantityRange')),
      packageTypeId: z.string(),
      deliveryRequirementId: z.string(),

      lengthCm: dimensionField,
      widthCm: dimensionField,
      heightCm: dimensionField,
      weightKg: z.number({ error: weight }).positive(weight).max(limits.weightKg.max, weight).refine(hasAtMostTwoDecimals, t('sourcing.server.form.decimalScale')),

      handlingClass: z.enum(HANDLING_CLASSES),
      /** `null`: chưa khai bao bì. */
      packagingKind: z.enum(PACKAGING_KINDS).nullable(),
      destination: z.string().trim().min(1, t('sourcing.form.destinationRequired')).max(255, t('sourcing.form.destinationMaxLength')),
      note: z.string(),

      orientation: z.string().refine(isValidOrientation, t('sourcing.form.orientationInvalid')),
      uprightOnly: z.boolean().nullable(),
      fragile: z.boolean(),
      /** Trống là không giới hạn (hoặc theo loại kiện), 0 là không đặt gì lên trên. */
      maxTopLoadKg: z.number({ error: topLoad }).finite(topLoad).min(limits.maxTopLoadKg.min, topLoad).max(limits.maxTopLoadKg.max, topLoad).optional()
        .refine(hasAtMostTwoDecimals, t('sourcing.server.form.decimalScale')),
    })
    .superRefine((values, ctx) => {
      if (!isEditing && !values.deliveryRequirementId.trim()) {
        ctx.addIssue({ code: 'custom', path: ['deliveryRequirementId'], message: t('sourcing.server.form.requirementRequired') })
      }
      if (values.packageCode && values.quantity > 1 && values.packageCode.length + 1 + Math.max(3, String(values.quantity).length) > 100) {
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
  | 'maxTopLoadKg'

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
  packagingKind: null,
  destination: '',
  note: '',
  orientation: '',
  uprightOnly: null,
  fragile: false,
  maxTopLoadKg: undefined,
}

/**
 * Giá trị đầu của form: kiện đang sửa, hoặc mặc định của kiện mới. Ô yêu cầu giao chỉ có ở form thêm kiện nhưng schema vẫn đòi chuỗi:
 * kiện đang sửa mang yêu cầu giao của nó (hoặc chuỗi rỗng), nếu không form chặn lưu ở một ô không hiện ra và không báo gì.
 */
export function packageFormDefaults(editPackage: CargoPackage | undefined): DefaultValues<PackageFormValues> {
  if (!editPackage) return DEFAULT_VALUES
  return {
    deliveryRequirementId: editPackage.deliveryRequirementId ?? '',
    packageCode: editPackage.customerPackageCode ?? '',
    packageName: editPackage.packageName ?? '',
    quantity: 1,
    packageTypeId: editPackage.packageTypeId ?? NO_PACKAGE_TYPE,
    lengthCm: editPackage.lengthCm,
    widthCm: editPackage.widthCm,
    heightCm: editPackage.heightCm,
    weightKg: editPackage.weightKg,
    handlingClass: editPackage.handlingClass,
    packagingKind: editPackage.packagingKind ?? null,
    destination: editPackage.destination ?? '',
    note: editPackage.note ?? '',
    orientation: editPackage.orientation ?? '',
    uprightOnly: editPackage.uprightOnly ?? null,
    fragile: (editPackage.fragilityLevel ?? 0) >= FRAGILE_LEVEL_MIN,
    // Kiện cũ lưu "không cho xếp chồng": máy chủ đọc là không đặt gì lên trên, dù còn lưu tải trên
    maxTopLoadKg: editPackage.stackable === false ? 0 : editPackage.maxTopLoadKg ?? undefined,
  }
}

/**
 * Dữ liệu gửi máy chủ: có loại kiện thì không gửi kích thước (máy chủ lấy của loại kiện); sửa kiện không gửi yêu cầu giao và số lượng.
 * "Hàng dễ vỡ" gửi thành mức 3 / 0; sửa kiện chỉ gửi nó và tải trên khi ô đó vừa được đổi (vắng là máy chủ giữ giá trị đã lưu).
 * `PUT /api/packages/{id}` gán lại đơn của kiện theo `orderId` của thân gửi, nên sửa kiện gửi lại đúng đơn kiện đang có.
 */
export function packageInputOf(
  values: PackageFormValues,
  { isEditing, hasPackageType, orderId, editPackage, dirtyFields }: { isEditing: boolean; hasPackageType: boolean; orderId?: string; editPackage?: CargoPackage; dirtyFields?: Partial<Record<keyof PackageFormValues, boolean>> },
): CargoPackageInput {
  const sends = (field: 'fragile' | 'maxTopLoadKg') => !isEditing || dirtyFields?.[field] === true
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
    ...(values.packagingKind ? { packagingKind: values.packagingKind } : {}),
    destination: values.destination.trim(),
    note: values.note,
    orientation: values.orientation.trim() || undefined,
    uprightOnly: values.uprightOnly,
    fragilityLevel: sends('fragile') ? (values.fragile ? FRAGILE_LEVEL_MIN : 0) : undefined,
    maxTopLoadKg: sends('maxTopLoadKg') ? values.maxTopLoadKg : undefined,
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

const CLEARABLE = ['orientation', 'uprightOnly', 'maxTopLoadKg', 'packagingKind'] as const

/** Ô đã lưu nay bị xoá trắng thì xin máy chủ xoá; đổi tải trên của kiện cũ "không cho xếp chồng" thì bỏ luôn luật cũ đó. */
export function packingClearFields(values: PackageFormValues, saved: CargoPackage,
  dirtyFields: Partial<Record<keyof PackageFormValues, boolean>>): NonNullable<CargoPackageInput['clearFields']> {
  const cleared: NonNullable<CargoPackageInput['clearFields']> = CLEARABLE.filter((field) => {
    const value = values[field]
    const blank = value == null || (typeof value === 'string' && value.trim() === '')
    return dirtyFields[field] === true && saved[field] != null && blank
  })
  const replacesOldRule = saved.stackable === false && dirtyFields.maxTopLoadKg === true && values.maxTopLoadKg !== 0
  return replacesOldRule ? [...cleared, 'stackable'] : cleared
}
