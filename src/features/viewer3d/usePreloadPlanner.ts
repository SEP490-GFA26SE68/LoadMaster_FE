import { useEffect } from 'react'
import { savesData } from '@/lib/saves-data'
import { whenIdle } from '@/lib/when-idle'
import { viewerPageChunk } from './viewer-page-chunk'

/** Các màn dẫn thẳng vào Planner (Chi tiết chuyến, So sánh) tải sẵn cả màn lẫn khung 3D: bấm mở là có hình ngay. */
export function usePreloadPlanner(): void {
  useEffect(() => {
    if (!savesData()) return whenIdle(viewerPageChunk.preload)
  }, [])
}
