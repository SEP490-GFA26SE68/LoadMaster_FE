import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const STEPS = 5
const STOPS = 4

/** Dòng mô tả của dải trời lúc chưa đọc được chuyến: giữ chỗ để dải không cao thêm khi dữ liệu về. */
export function TripMetaSkeleton() {
  return <span className="flex h-5 items-center"><Skeleton dark className="h-3 w-110 max-w-full" /></span>
}

/** Tiến trình của chuyến lúc đang tải, trên dải trời: các mốc nối nhau như `ProgressSteps`, chưa mốc nào có màu. */
export function TripStepsSkeleton() {
  return (
    <div aria-hidden className="flex h-16 items-start overflow-hidden px-5 pt-1.5">
      {Array.from({ length: STEPS }, (_, index) => (
        <span key={index} className={cn('flex min-w-max items-start', index > 0 && 'flex-1')}>
          {index > 0 ? <span className="mx-2 mt-2.5 h-0.5 min-w-3 flex-1 rounded-full bg-cyan-100/16" /> : null}
          <span className="flex items-start gap-2.5">
            <span className="-mt-0.5 size-6 flex-none rounded-full border-[1.5px] border-cyan-100/30" />
            <span className="flex flex-col gap-2 pt-1">
              <Skeleton dark className="h-3 w-20" />
              <Skeleton dark className="h-2.5 w-24" />
            </span>
          </span>
        </span>
      ))}
    </div>
  )
}

/**
 * Thân của Chi tiết chuyến lúc đang tải, cùng lưới với màn thật: trái là thẻ tuyến (danh sách điểm giao cạnh bản đồ), phải là các thẻ
 * hàng và xe. Bản đồ là mảng phẳng, không vẽ tuyến giả. Dùng cho cả bản kho mẫu và bản máy chủ.
 */
export function TripDetailSkeleton() {
  const t = useT()
  return (
    <div role="status" aria-label={t('trips.detail.loading')} className="min-h-0 flex-1 overflow-hidden px-shell pt-6 pb-8">
      <div aria-hidden className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="overflow-hidden">
            <div className="flex h-24 flex-col justify-center gap-3 px-4.5">
              <div className="flex items-center justify-between gap-4">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-9 w-32 rounded-md" />
              </div>
              <Skeleton className="h-3 w-72 max-w-full" />
            </div>
            <div className="grid border-t border-line-soft sm:grid-cols-2">
              <div className="flex flex-col">
                {Array.from({ length: STOPS }, (_, index) => (
                  <div key={index} className="flex h-34 items-start gap-3 border-b border-line-soft px-4.5 py-4 last:border-b-0">
                    <Skeleton className="size-6 flex-none" />
                    <span className="flex min-w-0 flex-1 flex-col gap-2.5">
                      <Skeleton className="h-3.5 w-3/5" />
                      <Skeleton className="h-3 w-4/5" />
                      <Skeleton className="h-3 w-2/5" />
                    </span>
                  </div>
                ))}
              </div>
              <Skeleton className="h-full min-h-64 rounded-none max-sm:hidden" />
            </div>
          </Card>
          <Card className="flex flex-col">
            <div className="flex h-13 items-center border-b border-line-soft px-4.5"><Skeleton className="h-4 w-32" /></div>
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex h-12 items-center gap-6 border-b border-line-soft px-4.5 last:border-b-0">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 flex-1" />
                <Skeleton className="h-3 w-28 max-sm:hidden" />
                <Skeleton className="h-3 w-14" />
              </div>
            ))}
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <FactsSkeleton rows={0} />
          <FactsSkeleton rows={0} />
          <FactsSkeleton rows={10} />
        </div>
      </div>
    </div>
  )
}

/** Thẻ của cột phải: đầu thẻ 52 px rồi các dòng nhãn — giá trị. */
function FactsSkeleton({ rows }: { rows: number }) {
  return (
    <Card>
      <div className="flex h-13 items-center px-4.5"><Skeleton className="h-4 w-32" /></div>
      {rows === 0 ? null : (
        <div className="flex flex-col border-t border-line-soft px-4.5 py-1.5">
          {Array.from({ length: rows }, (_, index) => (
            <span key={index} className="flex h-9.5 items-center justify-between gap-4">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-20" />
            </span>
          ))}
        </div>
      )}
    </Card>
  )
}
