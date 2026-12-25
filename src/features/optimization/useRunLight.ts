import { useEffect, useState } from 'react'
import { canCreateWebGL, usesSoftwareRenderer } from '@/features/viewer3d/software-renderer'
import { whenIdle } from '@/lib/when-idle'

/**
 * Máy không có card đồ hoạ (hay trình duyệt không dựng được WebGL): hộp chạy tối ưu cho chuyển động đi từng nấc (`data-run-light`,
 * `run-stage.css`), vì ở máy đó mỗi khung hình của một chuyển động liền là một lần bộ xử lý tô lại gần cả hộp.
 *
 * Gọi ở màn chứa hộp và hỏi lúc màn rảnh, trước khi người dùng bấm chạy: lần hỏi đầu của trang dựng một ngữ cảnh WebGL, chặn luồng
 * chính vài chục ms.
 */
export function useRunLight(): boolean {
  const [light, setLight] = useState(false)
  useEffect(() => whenIdle(() => setLight(usesSoftwareRenderer() || !canCreateWebGL())), [])
  return light
}
