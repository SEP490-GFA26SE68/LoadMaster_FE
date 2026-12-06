/**
 * Kiểm quy tắc xếp hàng của form kiện (máy chủ), hàm thuần: định dạng ô Hướng đặt đúng như máy chủ đọc, và ba chỗ tự mâu thuẫn chỉ cảnh báo
 * (không chặn lưu).
 */

const MAX_LENGTH = 100
const PROFILE_IDS = new Set(['0', '1', '2', '3', '4', '5'])
const NAMES = new Set(['LWH', 'WLH', 'LHW', 'WHL', 'HLW', 'HWL'])
/** Hướng giữ chiều cao đứng: mã 0, 2 hay tên LWH, WLH. */
const UPRIGHT = new Set(['0', '2', 'LWH', 'WLH'])

/** Khoảng trắng hai đầu như `str.strip()` của dịch vụ tối ưu (`trim` của JS bỏ sót U+0085). */
const strip = (value: string) => value.replace(/^[\s\u0085]+|[\s\u0085]+$/gu, '')

const tokensOf = (value: string) => value.split(',').map((token) => strip(token).toUpperCase())

/**
 * Định dạng Hướng đặt máy chủ nhận: để trống (hay toàn khoảng trắng); hoặc danh sách ngăn bằng dấu phẩy mà mọi mục là mã 0–5, hoặc mọi mục
 * là tên LWH, WLH, LHW, WHL, HLW, HWL (không phân biệt hoa thường). Trộn hai loại, mục rỗng, ký tự ngăn khác hay dài quá 100 ký tự là sai.
 */
export function isValidOrientation(value: string): boolean {
  if ([...value].length > MAX_LENGTH) return false
  if (strip(value) === '') return true
  const tokens = tokensOf(value)
  return tokens.every((token) => PROFILE_IDS.has(token)) || tokens.every((token) => NAMES.has(token))
}

export type RuleWarning = 'UPRIGHT_LYING' | 'TOP_LOAD_NOT_STACKABLE' | 'LAYERS_NOT_STACKABLE'

export type RuleValues = {
  readonly orientation: string
  readonly uprightOnly: boolean
  readonly stackable: boolean
  readonly maxTopLoadKg: number | undefined
  readonly maxLayers: number | undefined
}

/** Chỗ tự mâu thuẫn giữa các ô quy tắc xếp hàng; Hướng đặt sai định dạng thì bỏ qua (ô đó đã báo lỗi riêng). */
export function ruleWarnings(values: RuleValues): RuleWarning[] {
  const warnings: RuleWarning[] = []
  if (values.uprightOnly && isValidOrientation(values.orientation) && strip(values.orientation) !== ''
    && tokensOf(values.orientation).some((token) => !UPRIGHT.has(token))) warnings.push('UPRIGHT_LYING')
  if (!values.stackable && (values.maxTopLoadKg ?? 0) > 0) warnings.push('TOP_LOAD_NOT_STACKABLE')
  if (!values.stackable && (values.maxLayers ?? 1) > 1) warnings.push('LAYERS_NOT_STACKABLE')
  return warnings
}
