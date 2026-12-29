import { useLayoutEffect, useRef, type RefObject } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { countFrame } from '@/lib/count-up'
import { onBeat, runsLight } from './run-beat'

/** Thời lượng một lần đếm, bằng `--dur-slow` (500 ms). */
const COUNT_MS = 500

/**
 * Số sống đếm tới **đúng** giá trị mới mỗi khi máy chủ báo số khác (`countFrame`: không vượt, không tự tăng khi không có số mới). Số ghi
 * thẳng vào phần tử, chỉ ở khung hình con số đổi; React chỉ vẽ lại khi có số mới: gắn `ref` vào thẻ có đúng một chuỗi con là `format(value)`.
 * Lần đầu, giảm chuyển động và tab đang ẩn thì đứng ngay ở số mới.
 */
export function useCountUp(value: number | null, format: (value: number) => string, step = 1): RefObject<HTMLSpanElement | null> {
  const still = usePrefersReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef(value)
  const text = useRef(format)
  useLayoutEffect(() => {
    text.current = format
  })

  useLayoutEffect(() => {
    const from = shown.current
    const element = ref.current
    if (value === null || element === null) {
      shown.current = value
      return
    }
    if (from === null || from === value || still || document.hidden || typeof requestAnimationFrame !== 'function') {
      shown.current = value
      if (element.textContent !== text.current(value)) element.textContent = text.current(value)
      return
    }
    element.textContent = text.current(from)
    const light = runsLight(element)
    let start: number | null = null
    let frame = 0
    const tick = (time: number) => {
      const now = light ? onBeat(time) : time
      start ??= now
      const next = countFrame(from, value, (now - start) / COUNT_MS, step)
      if (next !== shown.current) {
        shown.current = next
        element.textContent = text.current(next)
      }
      if (next !== value) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, step, still])

  return ref
}
