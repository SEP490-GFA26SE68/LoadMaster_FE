import { DEFAULT_MIN_SUPPORT_RATIO } from '@/domain/constraints'
import { FRAGILE_LEVEL_MIN, PACKAGE_LIMITS } from '../package-limits'
import { estimateTopLoadCapacity } from './top-load-capacity'

/**
 * Gợi ý quy tắc xếp hàng cho một kiện không gắn loại kiện (form kiện của máy chủ): luật cố định theo bao bì và hàng bên trong, **không AI**.
 * Hàm thuần — không React; trả giá trị cho từng ô kèm lý do là mã + tham số (giao diện dịch và định dạng số). Không đụng ưu tiên, bắt buộc
 * xếp, nhóm đóng gói. Mọi số đều là ước tính.
 */

export const PACKAGING_KINDS = ['CARTON_3PLY', 'CARTON_5PLY', 'WOOD_CRATE', 'PALLET', 'FOAM_BOX', 'SOFT_BAG'] as const
export type PackagingKind = (typeof PACKAGING_KINDS)[number]

export const CONTENT_KINDS = ['STANDARD', 'FRAGILE', 'LIQUID', 'HEAVY'] as const
export type ContentKind = (typeof CONTENT_KINDS)[number]

type CartonKind = Extract<PackagingKind, 'CARTON_3PLY' | 'CARTON_5PLY'>
type FixedKind = Extract<PackagingKind, 'WOOD_CRATE' | 'PALLET' | 'FOAM_BOX'>

/**
 * Hằng số của gợi ý — **ước tính, chờ số đo thật** của bao bì đang dùng. Một chỗ duy nhất: đổi số ở đây, không rải trong code.
 * - Carton: σ tính bằng công thức McKee (`estimateTopLoadCapacity`, cùng hàm với form loại kiện) từ độ bền nén cạnh ECT và độ dày tấm của
 *   từng loại; 3 lớp ≈ một lớp sóng C (ECT 32 lb/in ≈ 5.604 N/m, 4 mm), 5 lớp ≈ hai lớp sóng BC (ECT 48 lb/in ≈ 8.406 N/m, 7 mm).
 * - Thùng gỗ, pallet, thùng xốp: σ cố định (kg/m²); bao / túi mềm không chịu được hàng đè lên.
 * - Hàng dễ vỡ trong carton: giảm một nửa phần chịu đè (`fragileCartonFactor`).
 * - Mức dễ vỡ: thang 0–5 của máy chủ; từ `FRAGILE_LEVEL_MIN` (3) là hàng dễ vỡ, bộ tối ưu không xếp hàng đè lên — chất lỏng (2) thì không.
 * Kết quả luôn nằm trong `PACKAGE_LIMITS` (σ và tải đè ≤ 50.000, số tầng ≤ 20).
 */
export const PACKING_ESTIMATES = {
  carton: {
    CARTON_3PLY: { ectNPerM: 5604, thicknessCm: 0.4 },
    CARTON_5PLY: { ectNPerM: 8406, thicknessCm: 0.7 },
  } satisfies Record<CartonKind, { ectNPerM: number; thicknessCm: number }>,
  /** Hệ số an toàn k của công thức McKee (độ ẩm, thời gian lưu kho, rung khi chở). */
  safetyFactor: 3,
  sigmaKgM2: { WOOD_CRATE: 2500, PALLET: 1000, FOAM_BOX: 150 } satisfies Record<FixedKind, number>,
  fragileCartonFactor: 0.5,
  fragilityLevel: { STANDARD: 0, HEAVY: 0, LIQUID: 2, FRAGILE: FRAGILE_LEVEL_MIN } satisfies Record<ContentKind, number>,
} as const

/** Hai hướng giữ chiều cao đứng: 0 = L × W × H, 2 = W × L × H (cùng thứ tự với ô Hướng đặt). */
export const UPRIGHT_ORIENTATIONS = '0,2'
export const ALL_ORIENTATIONS = '0,1,2,3,4,5'

export type SuggestionInput = {
  readonly packaging: PackagingKind
  readonly contents: ContentKind
  readonly lengthCm: number
  readonly widthCm: number
  readonly heightCm: number
  readonly weightKg: number
}

export type SuggestedValues = {
  readonly orientation: string
  readonly uprightOnly: boolean
  readonly fragilityLevel: number
  readonly stackable: boolean
  /** `null`: để trống ô (bao mềm không có sức chịu nén mặt trên). */
  readonly topLoadCapacityKgM2: number | null
  readonly maxTopLoadKg: number
  readonly maxLayers: number
  readonly minSupportRatio: number
}

export type SuggestionField = keyof SuggestedValues

/** Lý do của một ô: mã + tham số; giao diện dịch. */
export type SuggestionReason =
  | { code: 'UPRIGHT'; contents: ContentKind }
  | { code: 'ANY_ORIENTATION'; contents: ContentKind }
  | { code: 'FRAGILITY'; contents: ContentKind; level: number }
  | { code: 'STACKABLE'; packaging: PackagingKind }
  | { code: 'NOT_STACKABLE'; packaging: PackagingKind }
  | { code: 'SIGMA_MCKEE'; packaging: PackagingKind; ectNPerM: number; thicknessMm: number; safetyFactor: number; fragile: boolean }
  | { code: 'SIGMA_FIXED'; packaging: PackagingKind }
  | { code: 'SIGMA_NONE'; packaging: PackagingKind }
  | { code: 'TOP_LOAD'; packaging: PackagingKind; lengthCm: number; widthCm: number; heightCm: number; maxTopLoadKg: number; fragile: boolean }
  | { code: 'TOP_LOAD_NONE'; packaging: PackagingKind }
  | { code: 'LAYERS'; maxTopLoadKg: number; weightKg: number; layers: number }
  | { code: 'LAYERS_NONE' }
  | { code: 'SUPPORT_DEFAULT'; ratio: number }

export type PackingSuggestion = {
  readonly values: SuggestedValues
  readonly reasons: Readonly<Record<SuggestionField, SuggestionReason>>
}

const positive = (value: number) => Number.isFinite(value) && value > 0
const isCarton = (kind: PackagingKind): kind is CartonKind => kind === 'CARTON_3PLY' || kind === 'CARTON_5PLY'
const round2 = (value: number) => Math.round(value * 100) / 100
const clamp = (value: number, limit: { readonly min: number; readonly max: number }) => Math.min(limit.max, Math.max(limit.min, value))
/** Bước nhỏ nhất của ô σ và ô tải đè. */
const MIN_LOAD = 0.01
/** Tải đè nguyên kg như trước; dưới 1 kg thì giữ hai chữ số thập phân, không về 0. */
const atLeastMinLoad = (kg: number) => (kg >= 1 ? Math.floor(kg) : Math.max(MIN_LOAD, Math.floor(kg * 100) / 100))

/** σ (kg/m²) theo bao bì; `null` khi bao bì không chịu được hàng đè lên. */
function sigmaOf(input: SuggestionInput): { sigma: number | null; reason: SuggestionReason } {
  const { packaging, contents } = input
  if (isCarton(packaging)) {
    const grade = PACKING_ESTIMATES.carton[packaging]
    const fragile = contents === 'FRAGILE'
    const estimate = estimateTopLoadCapacity({ ...grade, lengthCm: input.lengthCm, widthCm: input.widthCm, safetyFactor: PACKING_ESTIMATES.safetyFactor })
    const full = estimate?.topLoadCapacityKgM2 ?? 0
    return {
      sigma: round2(fragile ? full * PACKING_ESTIMATES.fragileCartonFactor : full),
      reason: { code: 'SIGMA_MCKEE', packaging, ectNPerM: grade.ectNPerM, thicknessMm: grade.thicknessCm * 10, safetyFactor: PACKING_ESTIMATES.safetyFactor, fragile },
    }
  }
  if (packaging === 'SOFT_BAG') return { sigma: null, reason: { code: 'SIGMA_NONE', packaging } }
  return { sigma: PACKING_ESTIMATES.sigmaKgM2[packaging], reason: { code: 'SIGMA_FIXED', packaging } }
}

/** `null` khi thiếu dài, rộng, cao hay khối lượng (cần để tính diện tích mặt trên và số tầng). */
export function suggestPackingRules(input: SuggestionInput): PackingSuggestion | null {
  const { packaging, contents, lengthCm, widthCm, heightCm, weightKg } = input
  if (![lengthCm, widthCm, heightCm, weightKg].every(positive)) return null

  const upright = contents === 'LIQUID' || contents === 'FRAGILE'
  const orientationReason: SuggestionReason = upright ? { code: 'UPRIGHT', contents } : { code: 'ANY_ORIENTATION', contents }
  const fragilityLevel = PACKING_ESTIMATES.fragilityLevel[contents]

  const { sigma: rawSigma, reason: sigmaReason } = sigmaOf(input)
  // Bao bì chịu được tải không bao giờ nhận σ hay tải đè bằng 0 (0 nghĩa là không chịu được gì): ít nhất 0,01
  const sigma = rawSigma === null ? null : clamp(Math.max(MIN_LOAD, rawSigma), PACKAGE_LIMITS.topLoadCapacityKgM2)
  const stackable = sigma !== null
  const topAreaM2 = (lengthCm * widthCm) / 10_000
  const maxTopLoadKg = sigma === null ? 0 : clamp(atLeastMinLoad(sigma * topAreaM2), PACKAGE_LIMITS.maxTopLoadKg)
  const maxLayers = stackable ? clamp(Math.floor(maxTopLoadKg / weightKg) + 1, PACKAGE_LIMITS.maxLayers) : 1

  return {
    values: {
      orientation: upright ? UPRIGHT_ORIENTATIONS : ALL_ORIENTATIONS,
      uprightOnly: upright,
      fragilityLevel,
      stackable,
      topLoadCapacityKgM2: sigma,
      maxTopLoadKg,
      maxLayers,
      minSupportRatio: DEFAULT_MIN_SUPPORT_RATIO,
    },
    reasons: {
      orientation: orientationReason,
      uprightOnly: orientationReason,
      fragilityLevel: { code: 'FRAGILITY', contents, level: fragilityLevel },
      stackable: stackable ? { code: 'STACKABLE', packaging } : { code: 'NOT_STACKABLE', packaging },
      topLoadCapacityKgM2: sigmaReason,
      maxTopLoadKg: stackable
        ? { code: 'TOP_LOAD', packaging, lengthCm, widthCm, heightCm, maxTopLoadKg, fragile: isCarton(packaging) && contents === 'FRAGILE' }
        : { code: 'TOP_LOAD_NONE', packaging },
      maxLayers: stackable ? { code: 'LAYERS', maxTopLoadKg, weightKg, layers: maxLayers } : { code: 'LAYERS_NONE' },
      minSupportRatio: { code: 'SUPPORT_DEFAULT', ratio: DEFAULT_MIN_SUPPORT_RATIO },
    },
  }
}
