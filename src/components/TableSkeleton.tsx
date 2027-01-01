import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'

/** Ô giữ chỗ của một cột: hai dòng chữ, một dòng, số căn phải, chip trạng thái, hay ô trống (cột menu). */
export type TableSkeletonColumn = { width: string; kind: 'lines' | 'line' | 'number' | 'chip' | 'none' }

/** Bề rộng dòng chữ của từng dòng bảng, để các dòng không đều tăm tắp. */
const LINE_WIDTHS = ['82%', '64%', '92%', '58%', '76%', '88%', '68%', '80%']

const cellOf = (kind: TableSkeletonColumn['kind'], width: string | undefined) => {
  switch (kind) {
    case 'lines':
      return (
        <span className="flex min-w-0 flex-col gap-2">
          <Skeleton className="h-3" style={{ width }} />
          <Skeleton className="h-2.5 w-1/2" />
        </span>
      )
    case 'line':
      return <Skeleton className="h-3" style={{ width }} />
    case 'number':
      return <Skeleton className="ml-auto h-3 w-10" />
    case 'chip':
      return <Skeleton className="h-6.5 w-24 max-w-full rounded-full" />
    case 'none':
      return <span />
  }
}

/**
 * Bảng dữ liệu đang tải: tiêu đề cột 40 px và các dòng 56 px như `DataTable` kiểu `paper` mật độ `roomy`, nên dữ liệu về thì dòng thay
 * dòng, không đẩy trang. Đặt trong thẻ bảng của màn; `toolbar` vẽ thêm đầu thẻ 56 px cho màn chưa dựng thanh tìm và lọc.
 */
export function TableSkeleton({ columns, rows = 8, label, toolbar = false, className }: {
  columns: readonly TableSkeletonColumn[]
  rows?: number
  label: string
  toolbar?: boolean
  /** Bề rộng nhỏ nhất của bảng thật (`min-w-…`), để cột không co khác bảng thật trên màn hẹp. */
  className?: string
}) {
  const grid = { gridTemplateColumns: columns.map((column) => column.width).join(' ') }
  return (
    <div role="status" aria-label={label} className="overflow-hidden">
      {toolbar ? (
        <div className="flex min-h-14 items-center justify-between gap-3 border-b border-border px-4 py-2">
          <Skeleton className="h-9 w-85 max-w-full rounded-md" />
          <span className="flex gap-2 max-lg:hidden">
            <Skeleton className="h-9 w-40 rounded-md" />
            <Skeleton className="h-9 w-40 rounded-md" />
          </span>
        </div>
      ) : null}
      <div className={className}>
        <div aria-hidden style={grid} className="grid h-10 items-center border-b border-border bg-table-head">
          {columns.map((column, index) => (
            <span key={index} className="min-w-0 px-3.5">
              {column.kind === 'none' ? null : <Skeleton className={cn('h-2.5 w-14 max-w-full', column.kind === 'number' && 'ml-auto')} />}
            </span>
          ))}
        </div>
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} aria-hidden style={grid} className="grid h-14 items-center border-b border-line-soft last:border-b-0">
            {columns.map((column, index) => <span key={index} className="min-w-0 px-3.5">{cellOf(column.kind, LINE_WIDTHS[(row + index * 3) % LINE_WIDTHS.length])}</span>)}
          </div>
        ))}
      </div>
    </div>
  )
}
