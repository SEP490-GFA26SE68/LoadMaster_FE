import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { RevealChromeContext } from './planner-shell-context'
import { canCreateWebGL } from './software-renderer'

/** Quá mốc này thì hiện giao diện dù khung 3D chưa gửi được shader: gói 3D về chậm, không mở được ngữ cảnh. */
export const CHROME_HOLD_LIMIT_MS = 400

/** Giao diện của Planner đã vẽ lần nào từ lúc tải trang chưa. Chỉ lần đầu là đắt: sau đó trình duyệt đã có sẵn pipeline vẽ nó. */
let painted = false

const HELD: CSSProperties = { visibility: 'hidden' }

/**
 * Vỏ màn Planner: nền tối và cột dọc của màn.
 *
 * Lần mở đầu tiên của trang, giao diện quanh khung 3D (đầu trang, nút, thanh phát) chờ tới lúc cảnh đã gửi shader đi dịch mới hiện; khung
 * xương (`ViewerSkeleton`) thì hiện ngay. Trình duyệt vẽ giao diện và chạy lệnh WebGL trong cùng một tiến trình: vẽ giao diện trước thì
 * lệnh mở ngữ cảnh rồi lệnh dịch shader đứng chờ sau nó, khung hình đầu tiên chậm khoảng 200 ms (đo 23/12/2026, máy có RTX 3060).
 */
export function PlannerShell({ children }: { children: ReactNode }) {
  const [held, setHeld] = useState(() => !painted && canCreateWebGL())
  const reveal = useCallback(() => setHeld(false), [])
  useEffect(() => {
    if (!held) {
      painted = true
      return
    }
    const limit = setTimeout(reveal, CHROME_HOLD_LIMIT_MS)
    return () => clearTimeout(limit)
  }, [held, reveal])

  return (
    <RevealChromeContext value={reveal}>
      <div className="h-dvh overflow-hidden bg-canvas-1">
        <div className="flex h-full flex-col" style={held ? HELD : undefined}>{children}</div>
      </div>
    </RevealChromeContext>
  )
}
