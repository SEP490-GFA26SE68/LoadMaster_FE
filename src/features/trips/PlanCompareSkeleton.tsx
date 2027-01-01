import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { RunPlanGrid } from './RunPlanCard'

/** Một lần chạy cho ba phương án A · B · C; số thật có thể ít hơn, nhưng lưới ba cột là dạng hay gặp nhất. */
const PLANS = 3
const METRICS = 7

/**
 * Các màn so sánh lúc đang tải, cùng thứ tự và bề cao với màn thật để dữ liệu về không đẩy trang:
 * `run` — dải lần chạy, ba thẻ phương án có ảnh, bảng chỉ số; `saved` — thẻ chọn phương án rồi bảng chỉ số; `routes` — ba thẻ tuyến có bản đồ.
 */
export function PlanCompareSkeleton({ kind }: { kind: 'run' | 'saved' | 'routes' }) {
  const t = useT()
  return (
    <div role="status" aria-label={t('trips.compare.loading')} className="flex flex-none flex-col gap-4">
      {kind === 'run' ? <RunStripSkeleton /> : null}
      {kind === 'saved' ? <PickerSkeleton /> : (
        <RunPlanGrid count={PLANS}>
          {Array.from({ length: PLANS }, (_, index) => kind === 'run' ? <PlanCardSkeleton key={index} /> : <RouteCardSkeleton key={index} />)}
        </RunPlanGrid>
      )}
      {kind === 'routes' ? null : <MetricsSkeleton columns={kind === 'saved' ? PLANS + 1 : PLANS} />}
    </div>
  )
}

function RunStripSkeleton() {
  return (
    <Card aria-hidden className="flex min-h-29.5 flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
      <span className="flex min-w-0 flex-1 basis-80 flex-col gap-3">
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-3 w-2/5" />
      </span>
      <Skeleton className="h-10 w-40 rounded-md" />
    </Card>
  )
}

function PlanCardSkeleton() {
  return (
    <Card aria-hidden className="flex min-w-0 flex-col overflow-hidden">
      <div className="flex h-23.5 flex-col gap-2.5 px-5 pt-5">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-3 w-48 max-w-full" />
      </div>
      <Skeleton className="h-52 rounded-none" />
      <div className="flex h-26 flex-col gap-3 px-5 py-4.5">
        <Skeleton className="h-3 w-4/5" />
        <Skeleton className="h-3 w-3/5" />
      </div>
      <div className="px-5 pt-6.5 pb-5"><Skeleton className="h-10 rounded-md" /></div>
    </Card>
  )
}

function RouteCardSkeleton() {
  return (
    <Card aria-hidden className="flex flex-col gap-3 p-5">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-3 w-40" />
      <Skeleton className="h-48 rounded-md" />
      <div className="flex flex-col border-t border-line-soft">
        {Array.from({ length: 3 }, (_, index) => (
          <span key={index} className="flex h-9.5 items-center justify-between border-b border-line-soft">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-16" />
          </span>
        ))}
      </div>
      <Skeleton className="mt-1 h-10 rounded-md" />
    </Card>
  )
}

/** Thẻ chọn phương án: hàng thẻ nhỏ có ảnh, chân thẻ có hai nút. */
function PickerSkeleton() {
  return (
    <Card aria-hidden>
      <div className="flex h-13 items-center border-b border-line-soft px-4.5"><Skeleton className="h-4 w-32" /></div>
      <div className="grid gap-3 px-5 py-4 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
        {Array.from({ length: PLANS + 1 }, (_, index) => (
          <div key={index} className="flex gap-3 rounded-lg border border-border p-2.5 sm:h-60.5 sm:flex-col">
            <Skeleton className="h-18 w-28 flex-none rounded-md sm:h-36 sm:w-full" />
            <span className="flex flex-1 flex-col gap-2.5 pt-1"><Skeleton className="h-3.5 w-24" /><Skeleton className="h-3 w-36" /></span>
          </div>
        ))}
      </div>
      <div className="flex min-h-17 items-center justify-between gap-2.5 border-t border-line-soft px-5 py-3.5">
        <Skeleton className="h-3 w-60" />
        <Skeleton className="h-10 w-36 rounded-md" />
      </div>
    </Card>
  )
}

function MetricsSkeleton({ columns }: { columns: number }) {
  const row = 'flex items-center gap-6 border-b border-line-soft px-4.5 last:border-b-0'
  const cells = Array.from({ length: columns }, (_, index) => index)
  return (
    <Card aria-hidden className="overflow-hidden">
      <div className="flex h-13 items-center border-b border-line-soft px-4.5"><Skeleton className="h-4 w-24" /></div>
      <div className={cn(row, 'h-14 bg-table-head')}>
        <span className="w-48 flex-none" />
        {cells.map((cell) => <span key={cell} className="flex-1"><Skeleton className="h-3 w-24 max-w-full" /></span>)}
      </div>
      {Array.from({ length: METRICS }, (_, index) => (
        <div key={index} className={cn(row, 'h-13')}>
          <span className="w-48 flex-none max-sm:w-24"><Skeleton className="h-3 w-3/4" /></span>
          {cells.map((cell) => <span key={cell} className="flex-1"><Skeleton className="h-3 w-16 max-w-full" /></span>)}
        </div>
      ))}
      <div className="flex h-15 items-center border-t border-line-soft px-4.5"><Skeleton className="h-3 w-24" /></div>
    </Card>
  )
}
