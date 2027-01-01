import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Khung cuộn ngang cho bảng nhiều cột ở màn hẹp: bảng giữ bề rộng tối thiểu (`className`, dạng `[&>table]:min-w-…`) để ô không đè lên nhau,
 * còn thanh phân trang và chú thích dưới bảng đứng yên theo mép trái. Màn đủ rộng thì không có thanh cuộn nào.
 */
export function TableScroll({ className, children }: { className: string; children: ReactNode }) {
  return <div className={cn('relative overflow-x-auto [&>*:not(table)]:sticky [&>*:not(table)]:left-0', className)}>{children}</div>
}
