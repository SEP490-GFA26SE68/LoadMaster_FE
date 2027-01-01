import { useEffect, useEffectEvent, useLayoutEffect, useRef, type KeyboardEvent, type SyntheticEvent } from 'react'

/**
 * Bàn phím và focus chung của cảnh và bản chữ. Cửa nào cũng là phần tử mang `data-dock-bay="<mã chuyến>"` trong một vùng
 * `data-dock-origin`: mũi tên, Home, End chuyển giữa các cửa của cùng vùng; Esc quay ra sân; quay ra thì con trỏ về đúng cửa vừa bấm.
 */
const BAY = '[data-dock-bay]'
const ORIGIN = '[data-dock-origin]'
/** Esc ở những chỗ này là của chính nó: đóng hộp thoại, menu, bỏ chữ đang gõ. */
const OWN_ESCAPE = '[role="dialog"],[role="menu"],[role="listbox"],input:not([type="range"]),textarea,select,[contenteditable="true"]'

const STEPS: Readonly<Record<string, (index: number, count: number) => number>> = {
  ArrowRight: (index, count) => Math.min(index + 1, count - 1),
  ArrowDown: (index, count) => Math.min(index + 1, count - 1),
  ArrowLeft: (index) => Math.max(index - 1, 0),
  ArrowUp: (index) => Math.max(index - 1, 0),
  Home: () => 0,
  End: (_index, count) => count - 1,
}

const baysIn = (area: ParentNode) => [...area.querySelectorAll<HTMLElement>(BAY)]
const originOf = (bay: Element) => bay.closest<HTMLElement>(ORIGIN)?.dataset.dockOrigin ?? null

export function useYardKeyboard({ openCode, onClose }: { openCode: string; onClose: () => void }) {
  const area = useRef<HTMLDivElement>(null)
  const lastOrigin = useRef<string | null>(null)
  const shown = useRef(openCode)

  const closeOnEscape = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    if (event.target instanceof Element && event.target.closest(OWN_ESCAPE)) return
    onClose()
  })

  const isOpen = openCode !== ''
  // Chuyến mở ra ở đầu vùng cuộn, dù người dùng vừa bấm một cửa ở cuối bảng
  useLayoutEffect(() => {
    if (openCode !== '' && area.current) area.current.scrollTop = 0
  }, [openCode])

  useEffect(() => {
    if (!isOpen) return
    const listen = (event: globalThis.KeyboardEvent) => closeOnEscape(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [isOpen])

  useEffect(() => {
    const closed = shown.current
    shown.current = openCode
    if (openCode !== '' || closed === '') return
    // Người dùng đã đặt con trỏ chỗ khác (ô ngày, thanh điều hướng) thì không kéo về
    if (document.activeElement !== null && document.activeElement !== document.body) return
    const doors = baysIn(area.current ?? document).filter((bay) => bay.dataset.dockBay === closed)
    const door = doors.find((bay) => originOf(bay) === lastOrigin.current) ?? doors[0]
    door?.focus()
  }, [openCode])

  /** Nhớ cửa được bấm nằm ở cảnh hay ở bản chữ. */
  const remember = (event: SyntheticEvent) => {
    const bay = event.target instanceof Element ? event.target.closest(BAY) : null
    if (bay) lastOrigin.current = originOf(bay)
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key]
    if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return
    const bay = event.target instanceof Element ? event.target.closest<HTMLElement>(BAY) : null
    const row = bay?.closest(ORIGIN)
    if (!bay || !row) return
    const bays = baysIn(row)
    event.preventDefault()
    bays[step(bays.indexOf(bay), bays.length)]?.focus()
  }

  return { area, handlers: { onFocusCapture: remember, onClickCapture: remember, onKeyDown: handleKeyDown } }
}
