import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { useT } from '@/lib/i18n'
import { BILLING_GRID } from './billing-layout'

/** Các ô nhãn + giá trị của thẻ Gói hiện tại. */
const FIELDS = 4

/**
 * Khung chờ của màn Gói và credit: hai thẻ Gói hiện tại và Số dư, rồi thẻ Lịch sử, cùng lưới và chiều cao với màn thật để dữ liệu về không
 * đẩy trang. Băng đầu thẻ để xám: chưa biết hạng thì chưa tô màu.
 */
export function BillingSkeleton() {
  const t = useT()
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">{t('billing.loading')}</span>
      <div aria-hidden className={BILLING_GRID}>
        <Card className="flex flex-col">
          <div className="flex flex-col gap-2 rounded-t-[inherit] border-b border-line-soft bg-surface px-4.5 pt-3.5 pb-4">
            <div className="flex min-h-6 items-center justify-between">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3.5 w-24" />
            </div>
            <div className="flex h-8 items-center"><Skeleton className="h-6 w-36" /></div>
          </div>
          <div className="flex flex-1 flex-col gap-4 p-4.5">
            <div className="grid grid-cols-2 gap-x-6 gap-y-3">
              {Array.from({ length: FIELDS }, (_, index) => (
                <span key={index} className="flex h-10 flex-col justify-between">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-24" />
                </span>
              ))}
            </div>
            <Skeleton className="mt-auto h-10 w-24 rounded-md" />
          </div>
        </Card>
        <Card className="flex flex-col">
          <div className="flex min-h-13 items-center border-b border-line-soft px-4.5 py-3.5"><Skeleton className="h-4 w-20" /></div>
          <div className="flex flex-1 flex-col items-center gap-x-6 gap-y-4 p-4.5 sm:flex-row">
            <span className="flex flex-1 flex-col gap-2.5 self-stretch sm:self-center">
              <Skeleton className="h-8 w-32" />
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3.5 w-52" />
            </span>
            <Skeleton className="aspect-[1.45] w-full max-w-72 flex-none sm:w-1/2" />
          </div>
        </Card>
      </div>
      <Card aria-hidden className="flex flex-col gap-4 p-4.5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-56" />
        {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-4 w-full" />)}
      </Card>
    </div>
  )
}
