import { useEffect } from 'react'
import { canCreateWebGL } from './software-renderer'

/** Chừng này thời gian tab đang hiện mà khung 3D chưa vẽ khung hình nào thì thôi chờ. Cùng hạn với khung 3D trang giới thiệu. */
export const FIRST_FRAME_LIMIT_MS = 15_000

/**
 * Chốt cho nơi chờ khung hình đầu tiên của khung 3D (`FirstFrame`): khung không vẽ được thì gọi `onGiveUp` thay vì chờ mãi.
 * Không tạo được WebGL thì biết ngay — `<Canvas>` tạo ngữ cảnh trong một hàm async nên lỗi đó không tới ranh giới lỗi nào. Lý do khác
 * thì hết hạn; tab ẩn không vẽ khung hình nào nên không tính giờ.
 */
export function useFirstFrameLimit(waiting: boolean, onGiveUp: () => void) {
  useEffect(() => {
    if (!waiting) return
    if (!canCreateWebGL()) {
      onGiveUp()
      return
    }
    let timer = 0
    const arm = () => {
      window.clearTimeout(timer)
      if (!document.hidden) timer = window.setTimeout(onGiveUp, FIRST_FRAME_LIMIT_MS)
    }
    arm()
    document.addEventListener('visibilitychange', arm)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', arm)
    }
  }, [waiting, onGiveUp])
}
