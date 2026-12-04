import { useCallback, type RefCallback } from 'react'

/**
 * Ref callback ghi `data-in-view` lên phần tử khi nó có mặt trong khung nhìn và gỡ khi nó ra khỏi — thẳng vào DOM, không state React
 * (không vẽ lại thẻ theo cuộn). CSS đọc thuộc tính đó để chỉ chạy chuyển động trang trí khi người xem nhìn thấy (viền xoay của thẻ hạng AI
 * ở Bảng giá). Không có `IntersectionObserver` (jsdom, trình duyệt cũ) thì không ghi gì: chuyển động không chạy.
 */
export function useInViewAttr<T extends Element>(): RefCallback<T> {
  return useCallback((el: T | null) => {
    if (!el || typeof IntersectionObserver !== 'function') return
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) entry.target.toggleAttribute('data-in-view', entry.isIntersecting)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
}
