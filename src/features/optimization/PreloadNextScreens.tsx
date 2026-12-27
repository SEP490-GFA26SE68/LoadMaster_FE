import { useEffect } from 'react'
import { usePreloadPlanner } from '@/features/viewer3d/usePreloadPlanner'
import { savesData } from '@/lib/saves-data'
import { whenIdle } from '@/lib/when-idle'
import { comparisonPageChunk } from './comparison-page-chunk'

/**
 * Tải sẵn hai màn mở sau lần chạy — So sánh trước, rồi Planner kèm khung 3D — lúc màn Thiết lập tối ưu đang nghỉ. Là component để gỡ
 * được: hộp chạy mở thì gỡ, vì nạp gói So sánh giữ luồng chính khoảng 20 ms, gói 3D tới 40 ms (110 ms ở máy chậm), đúng lúc hình đang
 * chuyển động. Chưa kịp tải ở đây thì cảnh kết tải So sánh, và màn So sánh tự tải Planner.
 */
export function PreloadNextScreens() {
  useEffect(() => (savesData() ? undefined : whenIdle(comparisonPageChunk.preload)), [])
  usePreloadPlanner()
  return null
}
