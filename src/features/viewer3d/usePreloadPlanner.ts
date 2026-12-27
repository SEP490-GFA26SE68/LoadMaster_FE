import { useEffect } from 'react'
import { savesData } from '@/lib/saves-data'
import { preloadLoadPlanViewer } from './load-plan-viewer-chunk'

/** Chờ màn hiện xong và trình duyệt rảnh rồi mới tải trước, để không tranh mạng với dữ liệu của chính màn đang mở. */
const SETTLE_MS = 1_500

/** Các màn dẫn thẳng vào Planner (Chi tiết chuyến, So sánh) tải sẵn khung 3D: bấm mở là có hình ngay. */
export function usePreloadPlanner(): void {
  useEffect(() => {
    if (savesData()) return
    let idle: number | undefined
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(preloadLoadPlanViewer)
      else preloadLoadPlanViewer()
    }, SETTLE_MS)
    return () => {
      window.clearTimeout(timer)
      if (idle !== undefined) window.cancelIdleCallback(idle)
    }
  }, [])
}
