import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { useT } from '@/lib/i18n'

/** Màn Giám sát lúc đang tải: thẻ bản đồ cạnh danh sách chuyến, cùng lưới với `MonitoringBoard`. Bản đồ là mảng phẳng, không vẽ xe giả. */
export function MonitoringSkeleton() {
  const t = useT()
  return (
    <div role="status" aria-label={t('monitoring.loading')}>
      <div aria-hidden className="grid grid-cols-[minmax(0,1fr)_26rem] items-stretch gap-3 max-lg:grid-cols-1">
        <Card className="flex min-w-0 flex-col overflow-hidden">
          <div className="flex min-h-13 items-center justify-between gap-3 border-b border-line-soft px-4.5 py-3.5">
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-8 w-36 rounded-md max-sm:hidden" />
          </div>
          <Skeleton className="min-h-119 flex-1 rounded-none" />
        </Card>
        <Card className="flex min-w-0 flex-col">
          <div className="flex min-h-13 items-center border-b border-line-soft px-4.5"><Skeleton className="h-4 w-36" /></div>
          <div className="flex gap-2 border-b border-line-soft px-4.5 py-3">
            <Skeleton className="h-8 w-28 rounded-md" />
            <Skeleton className="h-8 w-24 rounded-md" />
          </div>
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex h-28 flex-col justify-center gap-2.5 border-b border-line-soft px-4.5 last:border-b-0">
              <span className="flex items-center justify-between gap-4"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-6 w-20 rounded-full" /></span>
              <Skeleton className="h-3 w-4/5" />
              <Skeleton className="h-3 w-3/5" />
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}
