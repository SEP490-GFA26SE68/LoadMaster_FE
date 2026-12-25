import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useT } from '@/lib/i18n'
import { savesData } from '@/lib/saves-data'
import { whenSettled } from '@/lib/when-idle'
import { inspectorChunk } from './inspector-chunk'
import type { InspectorTab } from './WorkspaceToolbar'

/**
 * Tab đang mở của hộp "Chi tiết / Hiển thị" (`null` là đóng). Gói của hộp đã về thì mở ngay trong cú bấm; chưa về thì tải rồi mới mở, tải
 * hỏng thì báo và để đóng. Lượt đang chờ bị bỏ khi có lượt đổi mới — kể cả đóng: vào Chỉnh sửa, "Chạy giả định" — hay khi phiên đã đóng.
 * `idle`: khung hình đầu đã vẽ, tải sẵn gói lúc trình duyệt rảnh được rồi.
 */
export function useInspectorTab(idle: boolean) {
  const t = useT()
  const [tab, setTab] = useState<InspectorTab | null>(null)
  const turn = useRef(0)
  useEffect(() => () => { turn.current += 1 }, [])
  useEffect(() => {
    if (idle && !savesData()) return whenSettled(inspectorChunk.preload)
  }, [idle])
  const open = useCallback((next: InspectorTab | null) => {
    const mine = ++turn.current
    if (next === null || inspectorChunk.ready()) return setTab(next)
    inspectorChunk.load().then(
      () => { if (mine === turn.current) setTab(next) },
      () => { if (mine === turn.current) toast.error(t('viewer.inspector.loadFailed')) },
    )
  }, [t])
  const close = useCallback(() => open(null), [open])
  return { tab, open, close }
}
