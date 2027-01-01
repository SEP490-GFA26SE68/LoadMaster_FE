import { useEffect, useRef, type PointerEvent, type RefObject } from 'react'

const START_MS = 420
const SWEEP_MS = 2400
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

/**
 * Vạch soi: 0 là cửa sau, 1 là vách trước. Ghi thẳng `--scan` vào khung cảnh và ô trượt, không qua state. Mở ra thì tự soi hết thùng một
 * lần (dưới ba giây) rồi đứng yên; người xem kéo thì lượt tự soi dừng ngay. Giảm chuyển động: thùng mở sẵn hoàn toàn.
 */
export function useScan(stage: RefObject<HTMLElement | null>, slider: RefObject<HTMLInputElement | null>, { rear, run, reduced }: { rear: number; run: number; reduced: boolean }) {
  const frame = useRef(0)

  const show = (share: number) => {
    const value = Math.min(1, Math.max(0, share))
    stage.current?.style.setProperty('--scan', value.toFixed(4))
    if (slider.current) slider.current.value = String(Math.round(value * 100))
  }
  const stop = () => cancelAnimationFrame(frame.current)

  useEffect(() => {
    if (reduced) {
      show(1)
      return
    }
    show(0)
    let begun: number | null = null
    const tick = (now: number) => {
      begun ??= now
      const passed = (now - begun - START_MS) / SWEEP_MS
      show(ease(Math.min(1, Math.max(0, passed))))
      if (passed < 1) frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
    return stop
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- lượt tự soi chạy đúng một lần khi cảnh mở ra
  }, [reduced])

  const drag = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    stop()
    show((event.clientX - box.left - rear) / run)
  }

  return {
    onSlide: (value: number) => {
      stop()
      show(value / 100)
    },
    pointer: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        drag(event)
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) drag(event)
      },
    },
  }
}
