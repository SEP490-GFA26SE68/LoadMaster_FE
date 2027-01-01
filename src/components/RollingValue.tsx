import { useLayoutEffect, useRef } from 'react'
import { useLocale } from '@/lib/i18n'
import { motionAllowed } from '@/lib/motion'
import { parseRolling, rollingFrame } from './rolling-value'

/** Bằng `--dur-slow`. */
const ROLL_MS = 500

/**
 * Một số tổng hợp **đã định dạng** lăn tới giá trị của nó: từ 0 khi hiện ra lần đầu, từ số đang hiện khi giá trị đổi; đọc lại ra cùng
 * giá trị thì đứng yên. Chuỗi không phải một con số ("—", "Không giới hạn") hiện thẳng.
 *
 * Chữ trong DOM **luôn là giá trị cuối** — trình đọc màn hình, bôi chép và bề rộng của ô không đổi trong lúc lăn; số đang chạy chỉ là lớp
 * vẽ (`data-roll`, xem `index.css`). Đặt trong thẻ có `tabular-nums`.
 */
export function RollingValue({ value }: { value: string }) {
  const { locale } = useLocale()
  const ref = useRef<HTMLSpanElement>(null)
  const shown = useRef<number | null>(null)

  useLayoutEffect(() => {
    const element = ref.current
    const target = parseRolling(value, locale)
    if (element === null || target === null || !motionAllowed()) {
      shown.current = target?.value ?? null
      return
    }
    const from = shown.current ?? 0
    shown.current = from
    if (from === target.value) return

    const draw = (progress: number) => {
      const frame = rollingFrame(target, from, progress)
      shown.current = frame.value
      element.dataset.roll = frame.text
      // Đi xuống một số ngắn hơn: giữ chỗ cho chuỗi đang vẽ để nó không đè lên đơn vị đứng sau.
      element.style.minWidth = frame.text.length > value.length ? `${frame.text.length}ch` : ''
    }
    const stop = () => {
      delete element.dataset.roll
      element.style.minWidth = ''
    }

    draw(0)
    let start: number | null = null
    let handle = requestAnimationFrame(function tick(time) {
      start ??= time
      const progress = (time - start) / ROLL_MS
      if (progress >= 1) {
        shown.current = target.value
        stop()
        return
      }
      draw(progress)
      handle = requestAnimationFrame(tick)
    })
    return () => {
      cancelAnimationFrame(handle)
      stop()
    }
  }, [value, locale])

  return <span ref={ref}>{value}</span>
}
