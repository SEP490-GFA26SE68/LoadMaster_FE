import { useEffect, useState } from 'react'
import type { BayState, DockBay } from '../dock-types'

type Seen = { readonly code: string | null; readonly state: BayState | null }

/** Tài xế bấm xuất phát đúng lúc cửa đang mở: giữ cảnh sân thêm `ms` cho xe rời cửa rồi mới sang cảnh đường. Mở chuyến đã chạy thì không chờ. */
export function useDeparture(bay: DockBay | null, ms: number): boolean {
  const code = bay?.code ?? null
  const state = bay?.state ?? null
  const [seen, setSeen] = useState<Seen>({ code, state })
  const [isLeaving, setIsLeaving] = useState(false)

  if (seen.code !== code || seen.state !== state) {
    setSeen({ code, state })
    setIsLeaving(code !== null && seen.code === code && state === 'inTransit')
  }

  useEffect(() => {
    if (!isLeaving) return
    const timer = setTimeout(() => setIsLeaving(false), ms)
    return () => clearTimeout(timer)
  }, [isLeaving, ms])

  return isLeaving
}
