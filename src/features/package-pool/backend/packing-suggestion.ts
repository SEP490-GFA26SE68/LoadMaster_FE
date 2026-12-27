import { PACKAGE_LIMITS } from '../package-limits'
import { estimateTopLoadCapacity } from './top-load-capacity'

/**
 * Gợi ý quy tắc xếp hàng cho một kiện không gắn loại kiện (form kiện của máy chủ): luật cố định theo bao bì và hàng bên trong, **không AI**.
 * Hàm thuần — không React; trả giá trị cho **đúng bốn ô form đang hiện** (hướng đặt, giữ thẳng đứng, hàng dễ vỡ, tải trên tối đa) kèm lý do
 * là mã + tham số (giao diện dịch và định dạng số). Mọi số đều là ước tính.
 */

export const PACKAGING_KINDS = ['CARTON_3PLY', 'CARTON_5PLY', 'WOOD_CRATE', 'PALLET', 'FOAM_BOX', 'SOFT_BAG'] as const
export type PackagingKind = (typeof PACKAGING_KINDS)[number]

export const CONTENT_KINDS = ['STANDARD', 'FRAGILE', 'LIQUID', 'HEAVY'] as const
export type ContentKind = (typeof CONTENT_KINDS)[number]

type CartonKind = Extract<PackagingKind, 'CARTON_3PLY' | 'CARTON_5PLY'>
type FixedKind = Extract<PackagingKind, 'WOOD_CRATE' | 'PALLET' | 'FOAM_BOX'>

/**
 * Hằng số của gợi ý — **ước tính, chờ số đo thật** của bao bì đang dùng. Một chỗ duy nhất: đổi số ở đây, không rải trong code.
 * Tải trên tối đa = sức chịu nén mặt trên × diện tích mặt trên:
 * - Carton: sức chịu nén tính bằng công thức McKee (`estimateTopLoadCapacity`) từ độ bền nén cạnh ECT và độ dày tấm của từng loại;
 *   3 lớp ≈ một lớp sóng C (ECT 32 lb/in ≈ 5.604 N/m, 4 mm), 5 lớp ≈ hai lớp sóng BC (ECT 48 lb/in ≈ 8.406 N/m, 7 mm).
 * - Thùng gỗ, pallet, thùng xốp: số cố định (kg/m²); bao / túi mềm không đặt gì lên trên.
 * - Hàng dễ vỡ: không đặt gì lên trên, bao bì nào cũng vậy.
 * Kết quả luôn nằm trong `PACKAGE_LIMITS` (tải trên ≤ 50.000 kg).
 */
export const PACKING_ESTIMATES = {
  carton: {
    CARTON_3PLY: { ectNPerM: 5604, thicknessCm: 0.4 },
    CARTON_5PLY: { ectNPerM: 8406, thicknessCm: 0.7 },
  } satisfies Record<CartonKind, { ectNPerM: number; thicknessCm: number }>,
  /** Hệ số an toàn k của công thức McKee (độ ẩm, thời gian lưu kho, rung khi chở). */
  safetyFactor: 3,
  sigmaKgM2: { WOOD_CRATE: 2500, PALLET: 1000, FOAM_BOX: 150 } satisfies Record<FixedKind, number>,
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
}

export type SuggestedValues = {
  readonly orientation: string
  readonly uprightOnly: boolean
  readonly fragile: boolean
  readonly maxTopLoadKg: number
}

export type SuggestionField = keyof SuggestedValues

/** Lý do của một ô: mã + tham số; giao diện dịch. */
export type SuggestionReason =
  | { code: 'UPRIGHT'; contents: ContentKind }
  | { code: 'ANY_ORIENTATION'; contents: ContentKind }
  | { code: 'FRAGILE' }
  | { code: 'NOT_FRAGILE'; contents: ContentKind }
  | ({ code: 'TOP_LOAD' } & TopLoadParams)
  | ({ code: 'TOP_LOAD_CARTON'; ectNPerM: number; thicknessMm: number; safetyFactor: number } & TopLoadParams)
  | { code: 'TOP_LOAD_FRAGILE' }
  | { code: 'TOP_LOAD_NONE'; packaging: PackagingKind }

type TopLoadParams = { packaging: PackagingKind; lengthCm: number; widthCm: number; heightCm: number; maxTopLoadKg: number }

export type PackingSuggestion = {
  readonly values: SuggestedValues
  readonly reasons: Readonly<Record<SuggestionField, SuggestionReason>>
}

const positive = (value: number) => Number.isFinite(value) && value > 0
const isCarton = (kind: PackagingKind): kind is CartonKind => kind === 'CARTON_3PLY' || kind === 'CARTON_5PLY'
/** Bước nhỏ nhất của ô tải trên: bao bì chịu được tải không bao giờ nhận 0 (0 là không đặt gì lên trên). */
const MIN_LOAD = 0.01
/** Tải trên làm tròn xuống kg; dưới 1 kg thì giữ hai chữ số thập phân, không về 0. */
const atLeastMinLoad = (kg: number) => (kg >= 1 ? Math.floor(kg) : Math.max(MIN_LOAD, Math.floor(kg * 100) / 100))

type Dimensions = Pick<SuggestionInput, 'lengthCm' | 'widthCm' | 'heightCm'>

/** Tải trên tối đa của bao bì chịu được tải: sức chịu nén mặt trên (kg/m²) × diện tích mặt trên. */
function bearingTopLoad(packaging: Exclude<PackagingKind, 'SOFT_BAG'>, { lengthCm, widthCm, heightCm }: Dimensions): { kg: number; reason: SuggestionReason } {
  const grade = isCarton(packaging) ? PACKING_ESTIMATES.carton[packaging] : null
  const { safetyFactor } = PACKING_ESTIMATES
  const capacity = isCarton(packaging)
    ? estimateTopLoadCapacity({ ...PACKING_ESTIMATES.carton[packaging], lengthCm, widthCm, safetyFactor })?.topLoadCapacityKgM2 ?? 0
    : PACKING_ESTIMATES.sigmaKgM2[packaging]
  const { min, max } = PACKAGE_LIMITS.maxTopLoadKg
  const kg = Math.min(max, Math.max(min, atLeastMinLoad((capacity * lengthCm * widthCm) / 10_000)))
  const params = { packaging, lengthCm, widthCm, heightCm, maxTopLoadKg: kg }
  return {
    kg,
    reason: grade
      ? { code: 'TOP_LOAD_CARTON', ...params, ectNPerM: grade.ectNPerM, thicknessMm: grade.thicknessCm * 10, safetyFactor }
      : { code: 'TOP_LOAD', ...params },
  }
}

function topLoadOf({ packaging, contents, ...dimensions }: SuggestionInput): { kg: number; reason: SuggestionReason } {
  if (contents === 'FRAGILE') return { kg: 0, reason: { code: 'TOP_LOAD_FRAGILE' } }
  if (packaging === 'SOFT_BAG') return { kg: 0, reason: { code: 'TOP_LOAD_NONE', packaging } }
  return bearingTopLoad(packaging, dimensions)
}

/** `null` khi thiếu dài, rộng hay cao (cần để tính diện tích mặt trên). */
export function suggestPackingRules(input: SuggestionInput): PackingSuggestion | null {
  const { contents, lengthCm, widthCm, heightCm } = input
  if (![lengthCm, widthCm, heightCm].every(positive)) return null

  const fragile = contents === 'FRAGILE'
  const upright = fragile || contents === 'LIQUID'
  const orientationReason: SuggestionReason = upright ? { code: 'UPRIGHT', contents } : { code: 'ANY_ORIENTATION', contents }
  const topLoad = topLoadOf(input)

  return {
    values: { orientation: upright ? UPRIGHT_ORIENTATIONS : ALL_ORIENTATIONS, uprightOnly: upright, fragile, maxTopLoadKg: topLoad.kg },
    reasons: {
      orientation: orientationReason,
      uprightOnly: orientationReason,
      fragile: fragile ? { code: 'FRAGILE' } : { code: 'NOT_FRAGILE', contents },
      maxTopLoadKg: topLoad.reason,
    },
  }
}
