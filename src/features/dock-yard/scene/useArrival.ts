import { useEffect, useState } from 'react'

/** Đã tới nơi: `ms` sau khi mở `code`. Trang mở sẵn ở một chuyến (đường dẫn sâu) thì coi như đứng đó từ đầu. */
export function useArrival(code: string | null, ms: number): boolean {
  const [reached, setReached] = useState(code)
  if (code === null && reached !== null) setReached(null)

  useEffect(() => {
    if (code === null) return
    const timer = setTimeout(() => setReached(code), ms)
    return () => clearTimeout(timer)
  }, [code, ms])

  return code !== null && reached === code
}
