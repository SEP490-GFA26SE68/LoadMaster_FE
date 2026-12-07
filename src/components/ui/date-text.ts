/**
 * Đọc và viết chữ của ô ngày, giờ, tháng (`DateInput`, `TimeInput`, `MonthInput`) — thuần, không React.
 *
 * Ô ngày của trình duyệt hiện ngày theo ngôn ngữ của máy: máy tiếng Anh (Mỹ) hiện "08/12/2026" là ngày 12 tháng 8, người
 * Việt đọc thành ngày 8 tháng 12. Ô của app luôn hiện `dd/mm/yyyy`, giờ 24 giờ `hh:mm`, tháng `mm/yyyy` ở mọi ngôn ngữ, còn giá trị
 * đưa cho form giữ đúng dạng của ô trình duyệt (`YYYY-MM-DD`, `HH:mm`, `YYYY-MM`) nên luật kiểm và API không đổi.
 *
 * Mỗi hàm `parse…` trả giá trị chuẩn, hoặc `null` khi chữ chưa đủ hay sai (ngày 31/02, giờ 25:00). Nhận thêm dạng chuẩn
 * (`2026-12-08`) để dán từ nơi khác vẫn được.
 */

const pad = (value: number) => String(value).padStart(2, '0')

function isRealDate(year: number, month: number, day: number): boolean {
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1) return false
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate()
}

function isoDate(year: number, month: number, day: number): string | null {
  return isRealDate(year, month, day) ? `${year}-${pad(month)}-${pad(day)}` : null
}

/** "08/12/2026", "8/12/2026", "8-12-2026", "8.12.2026", "08122026" hay "2026-12-08" → "2026-12-08". */
export function parseDateText(text: string): string | null {
  const value = text.trim()
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value)
  if (iso) return isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))
  const parts = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value) ?? /^(\d{2})(\d{2})(\d{4})$/.exec(value)
  return parts ? isoDate(Number(parts[3]), Number(parts[2]), Number(parts[1])) : null
}

/** "2026-12-08" → "08/12/2026"; giá trị không phải ngày chuẩn trả về như cũ. */
export function formatDateText(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : iso
}

/** "18:00", "18.00", "1800", "9:5", "9" → "18:00", "09:05", "09:00". Không nhận AM / PM: ô là giờ 24 giờ. */
export function parseTimeText(text: string): string | null {
  const value = text.trim()
  const match = /^(\d{1,2})(?:[:.h](\d{1,2}))?$/.exec(value) ?? /^(\d{2})(\d{2})$/.exec(value)
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2] ?? 0)
  return hour <= 23 && minute <= 59 ? `${pad(hour)}:${pad(minute)}` : null
}

/** "12/2026", "1/2026", "122026" hay "2026-12" → "2026-12". */
export function parseMonthText(text: string): string | null {
  const value = text.trim()
  const iso = /^(\d{4})-(\d{1,2})$/.exec(value)
  const parts = iso ? [iso[2], iso[1]] : (/^(\d{1,2})[/.-](\d{4})$/.exec(value) ?? /^(\d{2})(\d{4})$/.exec(value))?.slice(1)
  if (!parts) return null
  const month = Number(parts[0])
  const year = Number(parts[1])
  return month >= 1 && month <= 12 && year >= 1000 ? `${year}-${pad(month)}` : null
}

/** "2026-12" → "12/2026". */
export function formatMonthText(value: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(value)
  return match ? `${match[2]}/${match[1]}` : value
}
