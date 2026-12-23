import { useSyncExternalStore } from 'react'

/** Mốc `xl` của Tailwind: từ đây Planner đủ chỗ để hộp "Chi tiết / Hiển thị" đứng cạnh khung 3D. */
const WIDE_QUERY = '(min-width: 80rem)'

const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
const isWide = () => hasMatchMedia() && window.matchMedia(WIDE_QUERY).matches

function subscribe(onChange: () => void) {
  if (!hasMatchMedia()) return () => {}
  const media = window.matchMedia(WIDE_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** Khung nhìn rộng từ 1.280 px; không có `matchMedia` (jsdom) thì coi là màn hẹp. */
export const useWideScreen = () => useSyncExternalStore(subscribe, isWide, () => false)
