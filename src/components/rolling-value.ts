import { countFrame } from '@/lib/count-up'
import type { Locale } from '@/lib/i18n'

/** Một chuỗi số đã định dạng, tách để vẽ lại được các số ở giữa bằng đúng dạng đó. */
export interface RollingNumber {
  value: number
  prefix: string
  suffix: string
  decimals: number
  /** Có viết dấu nhóm nghìn; số dưới 1.000 không nói được nên coi là có. */
  grouped: boolean
  locale: Locale
}

const NUMBER: Record<Locale, RegExp> = {
  vi: /(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?/,
  en: /(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/,
}
const GROUP: Record<Locale, string> = { vi: '.', en: ',' }
const DECIMAL: Record<Locale, string> = { vi: ',', en: '.' }

/**
 * Đọc chuỗi đã định dạng ("9.972", "87,4%", "3.500.000 ₫") theo ngôn ngữ đang chọn. `null` khi không phải **một** con số: chữ
 * ("—", "Không giới hạn"), giờ, ngày, mã, số đứng sau chữ hay bắt đầu bằng 0 như số điện thoại — chuỗi đó hiện thẳng, không lăn.
 */
export function parseRolling(text: string, locale: Locale): RollingNumber | null {
  const match = NUMBER[locale].exec(text)
  if (match === null) return null
  const digits = match[0]
  const prefix = text.slice(0, match.index)
  const suffix = text.slice(match.index + digits.length)
  if (/[\p{L}\d]/u.test(prefix) || /\d/.test(suffix) || /^0\d/.test(digits)) return null
  const [whole = '', fraction = ''] = digits.split(DECIMAL[locale])
  const plain = whole.split(GROUP[locale]).join('')
  const value = Number(fraction === '' ? plain : `${plain}.${fraction}`)
  if (!Number.isSafeInteger(Math.trunc(value))) return null
  return { value, prefix, suffix, decimals: fraction.length, grouped: plain.length < 4 || whole !== plain, locale }
}

/** Chuỗi của một số ở giữa lúc lăn từ `from` tới `target`, cùng dấu nghìn, số lẻ, đơn vị với giá trị cuối; `progress` ≥ 1 là giá trị cuối. */
export function rollingFrame(target: RollingNumber, from: number, progress: number): { value: number; text: string } {
  const value = countFrame(from, target.value, progress, 10 ** -target.decimals)
  const [whole = '', fraction] = value.toFixed(target.decimals).split('.')
  const grouped = target.grouped ? whole.replace(/\B(?=(\d{3})+$)/g, GROUP[target.locale]) : whole
  const digits = fraction === undefined ? grouped : `${grouped}${DECIMAL[target.locale]}${fraction}`
  return { value, text: `${target.prefix}${digits}${target.suffix}` }
}
