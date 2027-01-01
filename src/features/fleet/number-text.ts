/** Một dấu ngăn dùng xuyên suốt, mỗi nhóm đúng ba chữ số, không bắt đầu bằng 0: "5.000", "1,234,567". */
const GROUPED = /^-?[1-9]\d{0,2}(?:\.\d{3})+$|^-?[1-9]\d{0,2}(?:,\d{3})+$/
/** Nhóm nghìn kèm phần thập phân viết bằng dấu kia: "5.000,25", "5,000.25". */
const GROUPED_DECIMAL = /^-?[1-9]\d{0,2}(?:\.\d{3})+,\d+$|^-?[1-9]\d{0,2}(?:,\d{3})+\.\d+$/
const PLAIN = /^-?\d+(?:[.,]\d+)?$/

/**
 * Số người dùng gõ trong ô có nhóm nghìn. Đúng ba chữ số sau một dấu là nhóm nghìn ("5.000" và "5,000" đều là 5000): cm chỉ lưu tới 0,1
 * và kg tới 0,01 nên không số nào của form có ba chữ số thập phân — số đọc ra không phụ thuộc ngôn ngữ đang chọn. Ô trống hay chữ không
 * đọc được: `NaN`, schema của form báo "Nhập số".
 */
export function readNumber(raw: string): number {
  const text = raw.replace(/\s/g, '')
  if (GROUPED.test(text)) return Number(text.replace(/[.,]/g, ''))
  if (GROUPED_DECIMAL.test(text)) {
    const cut = Math.max(text.lastIndexOf('.'), text.lastIndexOf(','))
    return Number(`${text.slice(0, cut).replace(/[.,]/g, '')}.${text.slice(cut + 1)}`)
  }
  return PLAIN.test(text) ? Number(text.replace(',', '.')) : Number.NaN
}
