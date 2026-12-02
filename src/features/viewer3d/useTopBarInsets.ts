import { useLayoutEffect, useState, type RefCallback } from 'react'
import { NO_INSETS, type Insets } from './scene/frame-fit'

/** Khoảng hở dưới thanh: nhãn kích thước neo giữa đường nên nửa trên của nhãn nhô lên khỏi điểm được canh. */
const LABEL_CLEARANCE_PX = 16

/**
 * Lề trên của khung 3D có thanh nút nổi ở mép trên: đáy thanh (đo từ mép khung — thanh `absolute` trong khung `relative`) cộng khoảng
 * hở cho nhãn. Đo lại khi thanh đổi cỡ (một hàng ↔ hai hàng). Trả cùng một object khi số không đổi, để camera không canh lại vô cớ.
 */
export function useTopBarInsets(): readonly [ref: RefCallback<HTMLElement>, insets: Insets] {
  const [bar, setBar] = useState<HTMLElement | null>(null)
  const [insets, setInsets] = useState<Insets>(NO_INSETS)

  useLayoutEffect(() => {
    if (!bar) return
    const measure = () => {
      const top = Math.ceil(bar.offsetTop + bar.offsetHeight + LABEL_CLEARANCE_PX)
      setInsets((current) => (current.top === top ? current : { ...NO_INSETS, top }))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(bar)
    return () => observer.disconnect()
  }, [bar])

  return [setBar, insets]
}
