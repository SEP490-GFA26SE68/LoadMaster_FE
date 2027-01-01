import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Nút mở phần gập của một thẻ: chữ nói trong đó có gì, mũi tên xoay khi mở. Phần gập (`controls`) vẫn nằm trong trang và mang `hidden`, nên nơi
 * gọi giữ trạng thái mở. Nút không có viền hay nền riêng: phần gập là chi tiết, không cạnh tranh với hành động của màn.
 */
export function FoldToggle({ open, onToggle, controls, className, children }: {
  open: boolean
  onToggle: () => void
  controls: string
  className?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className={cn(
        'inline-flex min-h-9 items-center gap-1.5 rounded-md text-left text-small font-medium text-primary transition-colors duration-(--dur-fast) ease-standard hover:text-primary-hover',
        'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:min-h-14 pointer-coarse:text-body-lg',
        className,
      )}
    >
      {children}
      <ChevronDown aria-hidden strokeWidth={1.5} className={cn('size-4 flex-none transition-transform duration-(--dur-fast) ease-standard', open && 'rotate-180')} />
    </button>
  )
}
