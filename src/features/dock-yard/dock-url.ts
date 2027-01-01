import { parseDateText } from '@/components/ui/date-text'

/** Trạng thái trên URL của Sân kho: `?ngay=YYYY-MM-DD` (vắng là hôm nay) và `?chuyen=<mã>` (vắng là đứng ngoài sân). Thuần. */
export const DAY_PARAM = 'ngay'
export const TRIP_PARAM = 'chuyen'

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** Ngày gõ sai hoặc không có thật (31/02) đọc là hôm nay. */
export function dayOf(params: URLSearchParams, today: string): string {
  const day = params.get(DAY_PARAM) ?? ''
  return ISO_DAY.test(day) && parseDateText(day) !== null ? day : today
}

export const tripOf = (params: URLSearchParams): string => params.get(TRIP_PARAM) ?? ''

/** Giữ mọi tham số khác (`lang`, `debug`); hôm nay thì không ghi ngày. */
export function yardParams(current: URLSearchParams, { day, trip, today }: { day: string; trip: string; today: string }): URLSearchParams {
  const next = new URLSearchParams(current)
  if (day === today) next.delete(DAY_PARAM)
  else next.set(DAY_PARAM, day)
  if (trip === '') next.delete(TRIP_PARAM)
  else next.set(TRIP_PARAM, trip)
  return next
}

/** Địa chỉ của một cửa, cho liên kết trong bản chữ. */
export function yardSearch(current: URLSearchParams, target: { day: string; trip: string; today: string }): string {
  const query = yardParams(current, target).toString()
  return query === '' ? '' : `?${query}`
}
