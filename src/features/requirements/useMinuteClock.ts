import { useEffect, useState } from 'react'

/** Giờ hiện tại (ms), nhích mỗi phút: "còn 5 giờ" ở bảng yêu cầu giao không đứng im khi màn mở lâu. */
export function useMinuteClock(): number {
  const [nowMs, setNowMs] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  return nowMs
}
