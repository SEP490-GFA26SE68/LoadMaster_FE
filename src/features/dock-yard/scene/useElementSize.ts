import { useLayoutEffect, useState, type RefObject } from 'react'

export type ElementSize = {
  readonly width: number
  readonly height: number
  /** Từ 1.024 px: bảng thông tin đè lên cảnh thay vì nằm dưới. */
  readonly wide: boolean
}

const WIDE_PX = 1024
/** Môi trường không có bố cục (jsdom) vẫn dựng được cảnh. */
const UNMEASURED: ElementSize = { width: 1280, height: 640, wide: true }

/** Cỡ của một phần tử, đo trước khi vẽ lần đầu và mỗi khi nó đổi cỡ. `null` tới khi đo xong. */
export function useElementSize(target: RefObject<HTMLElement | null>): ElementSize | null {
  const [size, setSize] = useState<ElementSize | null>(null)

  useLayoutEffect(() => {
    const element = target.current
    if (!element) return
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element
      const next = width === 0 || height === 0 ? UNMEASURED : { width, height, wide: window.innerWidth >= WIDE_PX }
      setSize((current) => (current && current.width === next.width && current.height === next.height && current.wide === next.wide ? current : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [target])

  return size
}
