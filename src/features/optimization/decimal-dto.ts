/** BigDecimal của Jackson: số, hoặc chuỗi khi máy chủ ghi BigDecimal bằng chuỗi. */
export type Decimal = number | string

/** Số hữu hạn, hoặc `null` khi vắng hay không đọc được. */
export function finiteOf(value: Decimal | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}
