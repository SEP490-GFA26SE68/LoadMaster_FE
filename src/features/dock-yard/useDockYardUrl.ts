import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { dayOf, tripOf, yardSearch } from './dock-url'

/** Đánh dấu lần điều hướng mở cửa từ sân: quay ra là lùi một bước lịch sử, không chồng thêm một sân nữa. */
export const FROM_YARD = { fromYard: true } as const

const isFromYard = (state: unknown) => typeof state === 'object' && state !== null && 'fromYard' in state && state.fromYard === true

/** Ngày và chuyến đang mở của Sân kho nằm trên URL: chia sẻ được, tải lại được, nút Back của trình duyệt quay ra sân. */
export function useDockYardUrl(today: string) {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const day = dayOf(params, today)
  const trip = tripOf(params)

  const replace = (target: { day: string; trip: string }, state: unknown = null) =>
    void navigate({ search: yardSearch(params, { ...target, today }) }, { replace: true, state })

  return {
    day,
    trip,
    /** Địa chỉ mở một cửa, cho liên kết của bản chữ. */
    bayHref: (code: string) => yardSearch(params, { day, trip: code, today }),
    /** Đổi ngày là nhìn sân của ngày khác: đóng chuyến đang mở, không thêm bước lịch sử. */
    setDay: (next: string) => replace({ day: next, trip: '' }),
    open: (code: string) => void navigate({ search: yardSearch(params, { day, trip: code, today }) }, { state: FROM_YARD }),
    close: () => {
      if (isFromYard(location.state)) void navigate(-1)
      else replace({ day, trip: '' })
    },
    /** Chuyến trên URL thuộc ngày khác: sang đúng ngày của nó, cách quay ra giữ nguyên. */
    followTrip: (tripDay: string) => replace({ day: tripDay, trip }, location.state),
  }
}
