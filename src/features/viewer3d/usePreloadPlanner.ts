import { useEffect } from 'react'
import { savesData } from '@/lib/saves-data'
import { viewerPageChunk } from './viewer-page-chunk'

/** Chờ màn hiện xong và trình duyệt rảnh rồi mới tải trước, để không tranh mạng với dữ liệu của chính màn đang mở. */
const SETTLE_MS = 1_500

/** Các màn dẫn thẳng vào Planner (Chi tiết chuyến, So sánh) tải sẵn cả màn lẫn khung 3D: bấm mở là có hình ngay. */
export function usePreloadPlanner(): void {
  useEffect(() => {
    if (savesData()) return
    let idle: number | undefined
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(viewerPageChunk.preload)
      else viewerPageChunk.preload()
    }, SETTLE_MS)
    return () => {
      window.clearTimeout(timer)
      if (idle !== undefined) window.cancelIdleCallback(idle)
    }
  }, [])
}
