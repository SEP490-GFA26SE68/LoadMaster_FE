import { usePreloadPlanner } from '@/features/viewer3d/usePreloadPlanner'

/**
 * Tải sẵn Planner lúc màn Thiết lập tối ưu đang nghỉ. Là component để gỡ được: hộp chạy mở thì gỡ, vì chạy mã của gói 3D giữ luồng chính
 * tới 40 ms (110 ms ở máy chậm) đúng lúc hình đang chuyển động. Màn So sánh, nơi mở Planner sau lần chạy, tự tải nếu ở đây chưa kịp.
 */
export function PreloadPlanner() {
  usePreloadPlanner()
  return null
}
