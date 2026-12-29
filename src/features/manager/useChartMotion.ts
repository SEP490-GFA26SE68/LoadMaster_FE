import { useState } from 'react'
import type { BarRectangleItem } from 'recharts'
import { motionAllowed } from '@/lib/motion'
import { barFrame } from './bar-frame'

/** `--dur-slow`: recharts nhận số, không nhận biến CSS. */
const DRAW_MS = 500

/**
 * Chuyển động của một biểu đồ cột: mở ra thì cột vẽ dần một lần, đổi kỳ thì cột có ở cả hai kỳ chạy từ giá trị cũ tới giá trị mới (`barFrame`).
 * Xong thì tắt cho tới khi `data` đổi, nên đổi cỡ cửa sổ không làm cột đuổi theo lưới. Không được chạy chuyển động (người xem chọn
 * giảm chuyển động, tab ẩn, jsdom) thì cột đứng ngay ở giá trị cuối. `data` phải giữ tham chiếu giữa các lần vẽ.
 */
export function useChartMotion(data: readonly unknown[], nameKey: string) {
  const [drawn, setDrawn] = useState<readonly unknown[] | null>(null)
  return {
    isAnimationActive: drawn !== data && motionAllowed(),
    animationDuration: DRAW_MS,
    animationEasing: 'ease-out' as const,
    animationInterpolateFn: barFrame,
    animationMatchBy: (item: BarRectangleItem) => (item.payload as Record<string, string> | undefined)?.[nameKey] ?? null,
    onAnimationEnd: () => setDrawn(data),
  }
}
