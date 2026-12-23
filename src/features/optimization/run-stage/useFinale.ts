import { useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { finaleMs } from './run-finale'

/** Cảnh kết chỉ chạy khi trình duyệt cho biết người xem không chọn giảm chuyển động. Không hỏi được (jsdom) thì sang So sánh ngay. */
export function useFinaleMotion(): boolean {
  const reduced = usePrefersReducedMotion()
  return !reduced && typeof window.matchMedia === 'function'
}

/**
 * Rời hộp chạy sang màn So sánh, đúng một lần cho mỗi lần chạy (`runKey`): hết cảnh kết, hay ngay khi không có thẻ nào để dựng hoặc tab đang
 * ẩn. `runKey` là `null` khi chưa tới lúc (chưa có phương án, hay người dùng đã đóng hộp): hẹn giờ đang chờ bị bỏ, người dùng ở lại màn.
 */
export function useFinaleExit(runKey: string | null, cardCount: number, onLeave: () => void) {
  const left = useRef<string | null>(null)
  useEffect(() => {
    if (runKey === null || left.current === runKey) return
    const leave = () => {
      if (left.current === runKey) return
      left.current = runKey
      onLeave()
    }
    if (cardCount === 0 || document.hidden) {
      leave()
      return
    }
    const timer = window.setTimeout(leave, finaleMs(cardCount))
    const handleVisibility = () => { if (document.hidden) leave() }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [runKey, cardCount, onLeave])
}
