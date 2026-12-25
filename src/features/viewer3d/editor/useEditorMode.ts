import { useCallback, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { useT } from '@/lib/i18n'
import { savesData } from '@/lib/saves-data'
import { whenSettled } from '@/lib/when-idle'
import { editorChunk } from './editor-chunk'

type Mode = 'view' | 'edit'

/**
 * Đổi chế độ Xem / Chỉnh sửa. Gói Chỉnh sửa đã về thì đổi ngay; chưa về thì tải rồi mới đổi, tải hỏng thì báo và ở lại chế độ Xem.
 * Lượt đang chờ bị bỏ khi có lượt đổi mới, khi "Chạy giả định" đã mở, hay khi phiên đã đóng.
 */
export function useEditorMode(change: (mode: Mode) => void, driving: boolean): (mode: Mode) => void {
  const t = useT()
  const turn = useRef(0)
  const latest = useRef({ change, driving })
  useEffect(() => { latest.current = { change, driving } })
  useEffect(() => () => { turn.current += 1 }, [])
  return useCallback((mode: Mode) => {
    const mine = ++turn.current
    if (mode === 'view' || editorChunk.ready()) return change(mode)
    editorChunk.load().then(
      () => { if (mine === turn.current && !latest.current.driving) latest.current.change(mode) },
      () => { if (mine === turn.current) toast.error(t('viewer.editor.loadFailed')) },
    )
  }, [change, t])
}

/** Phương án chỉnh được: khung hình đầu vẽ xong và trình duyệt rảnh thì tải sẵn gói Chỉnh sửa, để bấm nút là vào ngay. */
export function usePreloadEditor(wanted: boolean): void {
  useEffect(() => {
    if (wanted && !savesData()) return whenSettled(editorChunk.preload)
  }, [wanted])
}
