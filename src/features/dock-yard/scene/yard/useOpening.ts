import { useEffect, useState } from 'react'

/** Một cửa sáng đèn mất chừng này, cửa kế bên trễ hơn một nhịp; cả lượt dưới 2 giây dù sân có bao nhiêu cửa. */
const LIGHT_MS = 620
const DOOR_BEAT_MS = 105
export const MAX_BEATS = 10

/** Tối: chưa đủ ảnh hoặc số liệu. Sáng dần: lượt mở màn, chạy đúng một lần. Sáng: sân ở trạng thái thật. */
export type OpeningPhase = 'dark' | 'lighting' | 'lit'

export function useOpening(isReady: boolean, reduced: boolean): OpeningPhase {
  const [hasStarted, setHasStarted] = useState(false)
  const [isOver, setIsOver] = useState(false)
  if (isReady && !hasStarted) setHasStarted(true)

  useEffect(() => {
    if (!hasStarted) return
    const timer = setTimeout(() => setIsOver(true), LIGHT_MS + DOOR_BEAT_MS * MAX_BEATS)
    return () => clearTimeout(timer)
  }, [hasStarted])

  if (!hasStarted) return 'dark'
  return isOver || reduced ? 'lit' : 'lighting'
}
