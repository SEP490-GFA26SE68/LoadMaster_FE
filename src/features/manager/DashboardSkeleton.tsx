import { Skeleton } from '@/components/ui/Skeleton'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { DASHBOARD_CAPABILITIES } from './dashboard-capabilities'
import { CHART_HEIGHT, INSIGHTS_GRID, KPI_GRID } from './dashboard-layout'

/** Chiều cao ô số đo trên màn thật: kho mẫu cao hơn một dòng vì ô Lấp đầy mang nhãn MOCK RESULT; màn rộng thì ghi chú còn một dòng. */
const KPI_HEIGHT = DASHBOARD_CAPABILITIES.backend
  ? 'min-h-26 xl:min-h-31 min-[105rem]:min-h-26'
  : 'min-h-26 xl:min-h-38 min-[105rem]:min-h-33.5'

/** Khung chờ của Bảng điều khiển: đúng lưới và chiều cao của màn thật (năm ô số, ba biểu đồ, thẻ đội xe) để số về mà trang không nhảy. */
export function DashboardSkeleton() {
  const t = useT()
  return (
    <div role="status" className="flex flex-none flex-col gap-4">
      <span className="sr-only">{t('manager.loading')}</span>
      <div className={KPI_GRID}>
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} data-skeleton="kpi" className={cn('flex items-center gap-3.5 rounded-lg border border-border bg-bg px-4.5 py-3.5 shadow-card', KPI_HEIGHT)}>
            <Skeleton className="size-10 flex-none rounded-md" />
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-6 w-20 max-w-full" />
              <Skeleton className="h-4 w-full" />
            </span>
          </div>
        ))}
      </div>
      <div className={INSIGHTS_GRID}>
        <ChartSkeleton className={CHART_HEIGHT.top} />
        <ChartSkeleton className={CHART_HEIGHT.top} />
        <ChartSkeleton className={CHART_HEIGHT.bottom} />
        <ChartSkeleton className={CHART_HEIGHT.bottom} />
      </div>
    </div>
  )
}

/** Giữ chỗ một thẻ biểu đồ — cả trong lúc tải chunk `recharts`. */
export function ChartSkeleton({ className }: { className: string }) {
  return (
    <div data-skeleton="chart" className={cn('flex flex-col gap-5 rounded-lg border border-border bg-bg p-5 shadow-card', className)}>
      <Skeleton className="h-6 w-48 max-w-full" />
      <Skeleton className="w-full flex-1" />
    </div>
  )
}
