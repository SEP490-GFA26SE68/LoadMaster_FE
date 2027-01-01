import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { doorsInView, firstCentre, railScroll, type DoorRange, type YardLayout } from './yard-view'

type RailView = { readonly range: DoorRange; readonly canLeft: boolean; readonly canRight: boolean }

/** Khi mở cửa, hai bên cửa còn thấy thêm vài khoang dù chúng nằm ngoài khung lúc chưa tiến vào. */
const AROUND_OPEN = 3

/**
 * Dãy cửa cuộn ngang: cửa nào cần dựng hình, còn cuộn được về phía nào, và vị trí cuộn lúc mở một cửa (máy quay tính từ đó). Chỉ vẽ lại khi
 * một trong các câu trả lời này đổi, không theo từng điểm cuộn.
 */
export function useYardRail({ layout, width, doors, selected }: { layout: YardLayout | null; width: number; doors: number; /** -1: không mở. */ selected: number }) {
  const rail = useRef<HTMLDivElement>(null)
  const centre = useRef<number | null>(null)
  const [view, setView] = useState<RailView | null>(null)
  const [openScroll, setOpenScroll] = useState(0)
  /** Lần đặt chỗ đầu tiên không chuyển động: mở thẳng một chuyến từ URL thì máy quay đứng sẵn ở cửa. */
  const [isPlaced, setIsPlaced] = useState(false)

  const read = () => {
    const element = rail.current
    if (!element || !layout) return
    const count = doors + 2 * layout.spare
    const range = doorsInView({ scroll: element.scrollLeft, width, door: layout.door, count })
    const first = layout.spare * layout.door
    const next = { range, canLeft: element.scrollLeft > first, canRight: element.scrollLeft + width < first + doors * layout.door }
    centre.current = (element.scrollLeft + width / 2) / layout.door - layout.spare
    setView((current) =>
      current && current.range.from === range.from && current.range.to === range.to && current.canLeft === next.canLeft && current.canRight === next.canRight ? current : next,
    )
  }

  useLayoutEffect(() => {
    const element = rail.current
    if (!element || !layout) return
    element.scrollLeft = railScroll(centre.current ?? firstCentre({ width, door: layout.door, doors }), layout, width)
    if (selected >= 0) {
      const left = (layout.spare + selected) * layout.door
      if (left < element.scrollLeft || left + layout.door > element.scrollLeft + width) element.scrollLeft = railScroll(selected + 0.5, layout, width)
      setOpenScroll(element.scrollLeft)
    }
    read()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `read` đọc đúng các giá trị dưới đây
  }, [layout, width, doors, selected])

  useEffect(() => {
    if (!layout) return
    const frame = requestAnimationFrame(() => setIsPlaced(true))
    return () => cancelAnimationFrame(frame)
  }, [layout])

  const scrollBy = (side: -1 | 1) => rail.current?.scrollBy({ left: side * Math.max(width * 0.7, layout?.door ?? 0), behavior: 'smooth' })

  const range = view?.range ?? { from: 0, to: -1 }
  const open = selected < 0 || !layout ? null : layout.spare + selected
  return {
    rail,
    onScroll: read,
    scrollBy,
    canLeft: view?.canLeft ?? false,
    canRight: view?.canRight ?? false,
    isDrawn: (index: number) => (index >= range.from && index <= range.to) || (open !== null && Math.abs(index - open) <= AROUND_OPEN),
    firstDrawn: range.from,
    openScroll,
    isPlaced,
  }
}
