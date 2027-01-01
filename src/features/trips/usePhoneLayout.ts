import { useSyncExternalStore } from 'react'

/** Dưới mốc `md` của Tailwind (768 px): danh sách chuyến là thẻ thay cho bảng. */
const PHONE_QUERY = '(max-width: 767.98px)'

/** jsdom không có `matchMedia`: coi như màn rộng, dựng bảng. */
const phoneMedia = () => (typeof window.matchMedia === 'function' ? window.matchMedia(PHONE_QUERY) : null)

function subscribe(onChange: () => void): () => void {
  const media = phoneMedia()
  media?.addEventListener('change', onChange)
  return () => media?.removeEventListener('change', onChange)
}

const isPhone = () => phoneMedia()?.matches ?? false

/** Khung nhìn hẹp hơn 768 px, đổi theo khi xoay máy hay kéo cửa sổ. Chỉ một trong hai bố cục được dựng, không giấu bố cục kia bằng CSS. */
export function usePhoneLayout(): boolean {
  return useSyncExternalStore(subscribe, isPhone, () => false)
}
