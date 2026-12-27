import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import type { PlanObjective } from '@/domain/models'
import { cn } from '@/lib/utils'
import { PlanCardHeading } from './PlanCardHeading'

/** Lưới thẻ theo số phương án của lần chạy: một phương án không giãn hết màn. */
const CARD_GRID: Readonly<Record<number, string>> = { 1: 'lg:max-w-xl', 2: 'lg:grid-cols-2' }

export function RunPlanGrid({ count, children }: { count: number; children: ReactNode }) {
  return <div className={cn('grid gap-4', CARD_GRID[count] ?? 'lg:grid-cols-3')}>{children}</div>
}

/**
 * Khung thẻ một phương án ở So sánh theo lần chạy, dùng chung cho hai nguồn: tên phương án kèm **tối đa một** nhãn trạng thái (`status`), hình
 * cách xếp tràn hai mép thẻ, vì sao nên hay chưa nên chọn (`children`), rồi lối mở Planner. Bốn hàng nằm trên lưới con của hàng thẻ từ `lg` nên
 * hình, lý do và nút của các thẻ thẳng nhau; hàng không có gì thì để trống. Chỉ số nằm chung ở bảng dưới các thẻ.
 */
export function RunPlanCard({ label, objective, status, figure, action, className, children, ...props }: {
  label: string
  objective: PlanObjective | null
  status?: ReactNode
  /** Hình cách xếp; `null` khi không dựng được hình thật. */
  figure: ReactNode
  action: ReactNode
  children?: ReactNode
  className?: string
  'aria-label'?: string
  role?: string
  'data-candidate'?: string
  'data-plan-card'?: string
}) {
  return (
    <Card {...props} className={cn('flex min-w-0 flex-col overflow-hidden lg:row-span-4 lg:grid lg:grid-rows-subgrid lg:gap-y-0', className)}>
      <div className="px-5 pt-4.5 pb-4">
        <PlanCardHeading label={label} objective={objective}>{status}</PlanCardHeading>
      </div>
      <div className="relative">{figure}</div>
      <div className="flex flex-col gap-3 px-5 py-4 empty:hidden lg:empty:block">{children}</div>
      <div className="mt-auto flex flex-col gap-2 px-5 pb-5">{action}</div>
    </Card>
  )
}
