import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { ChunkLoader } from '@/lib/chunk-loader'
import { useT } from '@/lib/i18n'
import { savesData } from '@/lib/saves-data'
import { whenIdle } from '@/lib/when-idle'

/**
 * Hộp chạy của màn; `Dialog` là `null` tới khi gói của nó về (`run-dialog-chunk`). Có lần chạy để hiện hay sắp có (`wanted`) thì tải ngay;
 * `preload` tải sẵn lúc trình duyệt rảnh, trừ khi bật tiết kiệm dữ liệu.
 *
 * Tải hỏng thì không ném lỗi như `useChunk`: lần chạy đã bắt đầu và đã tính credit, nên màn và dải "Đang chạy" phải còn nguyên. Nút "Mở lại
 * hộp chạy" gọi `reload` để tải lại, hỏng nữa mới báo.
 */
export function useRunDialog<Dialog>(chunk: ChunkLoader<Dialog>, { wanted, preload }: { wanted: boolean; preload: boolean }) {
  const t = useT()
  // Bọc trong object: đưa thẳng component vào `setState` thì React gọi nó như một hàm cập nhật
  const [loaded, setLoaded] = useState<{ Dialog: Dialog | null }>(() => ({ Dialog: chunk.ready() }))
  const missing = loaded.Dialog === null
  const load = useCallback(() => chunk.load().then((Dialog) => setLoaded({ Dialog })), [chunk])
  useEffect(() => {
    if (!missing) return undefined
    const loadQuietly = () => { load().catch(() => undefined) }
    if (wanted) loadQuietly()
    return !wanted && preload && !savesData() ? whenIdle(loadQuietly) : undefined
  }, [missing, wanted, preload, load])
  const reload = () => {
    if (missing) load().catch(() => toast.error(t('serverRun.background.loadFailed')))
  }
  return { Dialog: loaded.Dialog, reload }
}
