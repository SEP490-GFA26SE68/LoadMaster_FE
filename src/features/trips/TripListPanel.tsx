import type { ReactNode } from 'react'
import { TabsContent } from '@/components/ui/Tabs'
import { cn } from '@/lib/utils'

/**
 * Khung của danh sách chuyến: một thẻ — thanh tìm / lọc là đầu thẻ, bảng ngay dưới. Dưới 768 px khung bỏ viền và nền, vì mỗi chuyến
 * đã là một thẻ. `flex-none`: con `overflow-hidden` của cột flex không được co.
 */
export function TripListPanel({ value, children }: { value: string; children: ReactNode }) {
  return (
    <TabsContent
      value={value}
      className={cn(
        'relative flex-none overflow-hidden rounded-lg border border-border bg-bg shadow-card outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        'max-md:overflow-visible max-md:border-0 max-md:bg-transparent max-md:shadow-none',
      )}
    >
      {children}
    </TabsContent>
  )
}
