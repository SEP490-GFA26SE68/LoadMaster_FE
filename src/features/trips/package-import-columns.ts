import { HANDLING_CLASSES, type HandlingClass } from '@/domain/models'
import { createTranslator, isLocaleLoaded, loadLocale, LOCALES } from '@/lib/i18n'
import { normalizeSearchText } from '@/lib/list-filter'

/**
 * Cột của file nhập kiện (LM-093, D-49), theo thứ tự file mẫu: tên trường `CargoPackage` (Spec mục 6), riêng `fragile` là một câu có /
 * không và `maxTopLoadKg` để trống là không giới hạn (`stacking-rule` của domain đổi sang ba trường của Spec). Dòng tiêu đề nhận cả tên
 * trường lẫn tiêu đề tiếng Việt / tiếng Anh của từ điển (`trips.import.columns`), không phân biệt dấu, hoa thường và phần đơn vị trong
 * ngoặc: "Dài (cm)", "dai", "Length (cm)", "lengthCm" cùng là một cột.
 */
export const TEMPLATE_FIELDS = [
  'id',
  'name',
  'lengthCm',
  'widthCm',
  'heightCm',
  'weightKg',
  'quantity',
  'deliveryStop',
  'allowedOrientations',
  'keepUpright',
  'fragile',
  'maxTopLoadKg',
  'notes',
  // FE-3b-07 (D-68): loại hàng của kiện kho kiện tạo từ dòng này
  'handlingClass',
] as const

export type TemplateField = (typeof TEMPLATE_FIELDS)[number]

/**
 * Cột đọc được: cột của file mẫu và hai cột của file mẫu cũ còn ý nghĩa — "Cho xếp chồng" (không = không đặt gì lên trên) và tỷ lệ đỡ
 * đáy. Các cột cũ khác (số tầng, độ ưu tiên, bắt buộc xếp, nhóm) là cột không nhận ra: file vẫn nhập được, cột đó bị bỏ qua.
 */
export const IMPORT_FIELDS = [...TEMPLATE_FIELDS, 'stackable', 'minSupportRatio'] as const

export type ImportField = (typeof IMPORT_FIELDS)[number]

/** Cột phải có trong dòng tiêu đề; cột khác vắng hoặc ô trống thì lấy giá trị mặc định như kiện mới của form (LM-045). */
export const REQUIRED_FIELDS: readonly ImportField[] = ['id', 'name', 'lengthCm', 'widthCm', 'heightCm', 'weightKg', 'quantity', 'deliveryStop']

/** Tiêu đề cột để so: bỏ phần trong ngoặc (đơn vị), bỏ dấu, chỉ giữ chữ và số. "Khối lượng (kg)" → "khoiluong". */
export function normalizeHeader(title: string): string {
  return normalizeSearchText(title.replace(/\([^)]*\)/g, ' ')).replace(/[^a-z0-9]/g, '')
}

/** Tiêu đề và nhãn đọc theo cả hai ngôn ngữ: tải từ điển lười (`en`) trước khi đọc file. Chưa tải đủ thì không giữ bảng đã dựng. */
export function loadImportLocales(): Promise<void> {
  return Promise.all(LOCALES.map(loadLocale)).then(() => undefined)
}

const cacheable = () => LOCALES.every(isLocaleLoaded)

let headerAliases: ReadonlyMap<string, ImportField> | undefined
let handlingAliases: ReadonlyMap<string, HandlingClass> | undefined

/** Tiêu đề cột đã chuẩn hoá → trường: tên trường, tiêu đề vi và en. Hai trường trùng một tiêu đề là lỗi lập trình, báo ngay. */
export function importHeaderAliases(): ReadonlyMap<string, ImportField> {
  if (headerAliases) return headerAliases
  const aliases = new Map<string, ImportField>()
  const add = (title: string, field: ImportField) => {
    const key = normalizeHeader(title)
    const taken = aliases.get(key)
    if (taken !== undefined && taken !== field) throw new Error(`Tiêu đề cột "${title}" trùng giữa ${taken} và ${field}`)
    aliases.set(key, field)
  }
  for (const field of IMPORT_FIELDS) add(field, field)
  for (const locale of LOCALES) {
    const t = createTranslator(locale)
    for (const field of IMPORT_FIELDS) add(t(`trips.import.columns.${field}`), field)
  }
  for (const title of LEGACY_FRAGILITY_TITLES) add(title, 'fragile')
  if (cacheable()) headerAliases = aliases
  return aliases
}

/** Cột mức dễ vỡ của file mẫu cũ: tên trường, tiêu đề vi, en. */
const LEGACY_FRAGILITY_TITLES = ['fragilityLevel', 'Muc de vo', 'Fragility'] as const

/** Bốn mức của cột cũ đó (mã và nhãn vi / en, đã bỏ dấu) → có phải hàng dễ vỡ: chỉ mức cao nhất. */
export const LEGACY_FRAGILITY: ReadonlyMap<string, boolean> = new Map([
  ['none', false], ['low', false], ['medium', false], ['high', true],
  ['thap', false], ['trung binh', false], ['cao', true],
])

/** Loại hàng đã bỏ dấu → mã: chính mã (`FRAGILE`…) và nhãn vi/en của chip loại hàng ("Dễ vỡ", "Fragile"). */
export function importHandlingAliases(): ReadonlyMap<string, HandlingClass> {
  if (handlingAliases) return handlingAliases
  const aliases = new Map<string, HandlingClass>()
  for (const handlingClass of HANDLING_CLASSES) aliases.set(normalizeSearchText(handlingClass), handlingClass)
  for (const locale of LOCALES) {
    const t = createTranslator(locale)
    for (const handlingClass of HANDLING_CLASSES) aliases.set(normalizeSearchText(t(`common.handlingClasses.${handlingClass}`)), handlingClass)
  }
  if (cacheable()) handlingAliases = aliases
  return aliases
}
