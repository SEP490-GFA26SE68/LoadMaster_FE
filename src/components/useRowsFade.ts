import { useLayoutEffect, useRef, type RefObject } from 'react'
import { EASE_STANDARD, motionAllowed } from '@/lib/motion'
import { rowsSignature } from './rows-signature'

const FADE_MS = 150
const FADE_FROM = 0.35

/**
 * Thân bảng mờ rồi rõ khi **tập dòng đang hiện** đổi (đổi trang, lọc, sắp xếp), để mắt thấy bảng vừa là một danh sách khác. Gắn `ref`
 * vào `<tbody>`: chỉ chạy độ mờ trên chính nó, không gắn lại dòng nào — menu đang mở trong ô giữ nguyên. Lần đầu bảng hiện ra và đọc lại
 * cùng các dòng thì đứng yên.
 */
export function useRowsFade(rows: readonly { id: string; original: unknown }[], keyed: boolean): RefObject<HTMLTableSectionElement | null> {
  const body = useRef<HTMLTableSectionElement>(null)
  const previous = useRef<string | null>(null)
  const running = useRef<Animation | null>(null)
  const signature = rowsSignature(rows, keyed)

  useLayoutEffect(() => {
    const element = body.current
    const before = previous.current
    previous.current = element === null ? null : signature
    if (element === null || signature === null || before === null || before === signature || !motionAllowed()) return
    // Đang mờ sẵn (chờ máy chủ, hay gõ tiếp vào ô lọc giữa chừng) thì rõ lên từ đó, không chớp xuống lần nữa.
    const now = Number(getComputedStyle(element).opacity)
    running.current?.cancel()
    running.current = element.animate([{ opacity: now < 1 ? now : FADE_FROM }, { opacity: 1 }], { duration: FADE_MS, easing: EASE_STANDARD })
  }, [signature])

  return body
}
