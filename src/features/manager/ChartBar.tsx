import { Rectangle, useActiveTooltipDataPoints, useIsTooltipActive } from 'recharts'
import type { BarShapeProps } from 'recharts'
import { cn } from '@/lib/utils'
import { VALUE_LABEL } from './chart-style'

/** Khoảng từ đầu cột tới nhãn giá trị (như `LabelList position="right"`). */
const LABEL_GAP = 5

/**
 * Một cột của biểu đồ. Đang xem một cột (tooltip mở) thì các cột khác nhạt đi, nhãn số vẫn rõ và không cột nào đổi màu hay cỡ; đang
 * chỉ vào một ngày không có số thì không cột nào nhạt. Nhãn giá trị là số cuối cùng ngay từ đầu và đi theo đầu cột lúc cột dài ra —
 * `LabelList` của recharts giấu nhãn tới khi vẽ xong.
 */
export function ChartBar({ bar, nameKey, valueKey, label }: {
  bar: BarShapeProps
  /** Trường của dữ liệu nói cột là gì (ngày, trạng thái, xe). */
  nameKey: string
  valueKey: string
  label?: (value: number) => string
}) {
  const tooltipOpen = useIsTooltipActive()
  const viewed = useActiveTooltipDataPoints<Record<string, unknown>>()?.[0]
  const own = bar.payload as Record<string, unknown> | undefined
  const value = own?.[valueKey]
  const dimmed = tooltipOpen && typeof viewed?.[valueKey] === 'number' && viewed[nameKey] !== own?.[nameKey]
  return (
    <>
      <Rectangle
        x={bar.x}
        y={bar.y}
        width={bar.width}
        height={bar.height}
        radius={bar.radius}
        fill={bar.fill}
        className={cn('transition-opacity duration-(--dur-fast) ease-standard', dimmed && 'opacity-35')}
      />
      {label && typeof value === 'number' ? (
        <text x={bar.x + bar.width + LABEL_GAP} y={bar.y + bar.height / 2} dy="0.355em" {...VALUE_LABEL}>
          {label(value)}
        </text>
      ) : null}
    </>
  )
}
