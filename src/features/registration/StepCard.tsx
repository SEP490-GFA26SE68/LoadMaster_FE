import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Thẻ của một bước: tiêu đề là `<h1>` của trang và nói việc phải làm. Đặt `key` theo bước để thẻ trượt vào khi sang bước; `focusTitle`
 * đưa con trỏ về tiêu đề khi thẻ hiện ra (không dùng ở bước đầu lúc mở trang và ở bước có ô tự nhận con trỏ).
 */
export function StepCard({
  title,
  description,
  focusTitle = false,
  mascot,
  children,
}: {
  title: string
  description: ReactNode
  focusTitle?: boolean
  /** Linh vật trên tiêu đề (màn đã xong): cả thẻ căn giữa. */
  mascot?: ReactNode
  children: ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (focusTitle) heading.current?.focus()
  }, [focusTitle])

  return (
    <section className={cn('registration-step rounded-lg border border-border bg-bg px-8 py-7 shadow-card max-lg:px-4.5 max-lg:py-5.5', mascot && 'flex flex-col items-center text-center')}>
      {mascot}
      <h1 ref={heading} tabIndex={-1} className="font-display text-h1 font-bold text-ink-strong font-stretch-112% outline-none">
        {title}
      </h1>
      <p className="mt-1.5 max-w-[70ch] text-body text-text-3 max-lg:text-body-lg pointer-coarse:text-body-lg">{description}</p>
      {children}
    </section>
  )
}
