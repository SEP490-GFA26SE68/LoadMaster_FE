import { useDeferredValue, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Thân của hộp chạy (hình thùng xe, các bước, số sống) dựng sau vỏ hộp một nhịp. Trả lời của máy chủ mở hộp bằng một cập nhật đồng bộ: dựng
 * cả hộp trong lượt đó là một tác vụ dài đúng lúc hộp đang hiện. Lượt đầu chỉ có vỏ hộp, câu trạng thái và chỗ giữ cao đúng bằng thân sắp
 * vào (`className`, đo trên màn) nên hộp không nhảy; thân vào ở lượt vẽ nền, React tự cắt lát.
 */
export function RunBody({ className, children }: { className: string; children: ReactNode }) {
  const ready = useDeferredValue(true, false)
  return ready ? children : <div aria-hidden className={cn('lg:h-[29.5rem]', className)} />
}
