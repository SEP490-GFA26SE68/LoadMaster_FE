import { z } from 'zod'

import type { MessageKey } from '@/lib/i18n'

import type { PackageType, PackageTypeInput } from './package-types-api'

/**
 * Schema và giá trị của form loại kiện (máy chủ, `PackageTypeFormDialog`). Ô số đọc bằng `valueAsNumber`: ô "Tải trên tối đa" trống
 * là `NaN` — không giới hạn, gửi `null`; 0 là không đặt gì lên trên. Lỗi của ô đó là key từ điển; các ô khác giữ câu của zod.
 */

export const NON_NEGATIVE = 'physicalData.errors.nonNegative' satisfies MessageKey
export const DECIMAL_SCALE = 'physicalData.errors.decimalScale' satisfies MessageKey

/** Tối đa hai chữ số lẻ, như cột `NUMERIC(…, 2)` của máy chủ. */
export function hasAtMostTwoDecimals(value: number): boolean {
  const scaled = value * 100
  return Math.abs(scaled - Math.round(scaled)) < 1e-6
}

/** Ô "Tải trên tối đa", kg: trống (`NaN`) là không giới hạn (`null`); có số thì từ 0, tối đa hai chữ số lẻ. */
const optionalTopLoad = z
  .union([z.number(), z.nan()])
  .superRefine((value, ctx) => {
    if (Number.isNaN(value)) return
    if (!Number.isFinite(value) || value < 0) ctx.addIssue({ code: 'custom', message: NON_NEGATIVE })
    else if (!hasAtMostTwoDecimals(value)) ctx.addIssue({ code: 'custom', message: DECIMAL_SCALE })
  })
  .transform((value) => (Number.isNaN(value) ? null : value))

export const packageTypeFormSchema = z.object({
  typeCode: z.string(),
  name: z.string().trim().min(1),

  lengthCm: z.number().int().positive(),
  widthCm: z.number().int().positive(),
  heightCm: z.number().int().positive(),

  weightKg: z.number().positive(),
  maxStackWeightKg: optionalTopLoad,

  isFragile: z.boolean(),
  rotationAllowed: z.boolean(),
  allowRotateX: z.boolean(),
  allowRotateY: z.boolean(),
  allowRotateZ: z.boolean(),
})

export type PackageTypeFormInput = z.input<typeof packageTypeFormSchema>
export type PackageTypeFormValues = z.output<typeof packageTypeFormSchema>

const DEFAULT_VALUES: PackageTypeFormInput = {
  typeCode: '',
  name: '',
  lengthCm: 1,
  widthCm: 1,
  heightCm: 1,
  weightKg: 1,
  maxStackWeightKg: Number.NaN,
  isFragile: false,
  rotationAllowed: true,
  allowRotateX: true,
  allowRotateY: true,
  allowRotateZ: true,
}

export function toPackageTypeForm(type?: PackageType): PackageTypeFormInput {
  if (!type) return DEFAULT_VALUES
  return {
    typeCode: type.typeCode ?? '',
    name: type.name,
    lengthCm: type.lengthCm,
    widthCm: type.widthCm,
    heightCm: type.heightCm,
    weightKg: type.weightKg,
    maxStackWeightKg: type.maxStackWeightKg ?? Number.NaN,
    isFragile: type.isFragile,
    rotationAllowed: type.rotationAllowed,
    allowRotateX: type.allowRotateX,
    allowRotateY: type.allowRotateY,
    allowRotateZ: type.allowRotateZ,
  }
}

/** `saved` là loại kiện đang sửa: để trống ô tải trên đã có số thì xin máy chủ xoá số đó. */
export function toPackageTypeInput(values: PackageTypeFormValues, saved?: PackageType): PackageTypeInput {
  const clearsTopLoad = saved?.maxStackWeightKg != null && values.maxStackWeightKg === null
  return {
    ...values,
    ...(clearsTopLoad ? { clearFields: ['maxStackingWeightKg' as const] } : {}),
    typeCode: values.typeCode.trim() || null,
    name: values.name.trim(),
  }
}
