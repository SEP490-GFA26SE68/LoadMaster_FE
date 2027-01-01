import { Headset } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { initialsOf } from '@/types/user'
import './support.css'

/**
 * Một tin của cuộc trao đổi. **Bên** nói tin của ai so với người xem (của mình dồn phải), **màu** nói người viết: đội hỗ trợ nền cyan đậm,
 * khách nền trắng — hai nghĩa giữ nguyên ở cả màn `/ho-tro` lẫn hộp thoại của người gửi. Hai chữ cái của khách vẽ bằng `::before` vì tên
 * đầy đủ đứng ngay trong tin.
 */
export function ChatBubble({ own, staff, name, head, at, time, children }: {
  own: boolean
  staff: boolean
  /** Tên người viết, cho ô chữ cái. */
  name: string
  /** Dòng đầu của tin: tên, vai trò. */
  head: string
  at?: string
  time?: string
  children: ReactNode
}) {
  return (
    <div className={cn('support-bubble flex items-end gap-2', own && 'flex-row-reverse')}>
      <span
        aria-hidden
        data-initials={staff ? undefined : initialsOf(name)}
        className={cn(
          'grid size-8 flex-none place-items-center rounded-md font-display text-fine font-bold max-sm:hidden',
          staff ? 'bg-cyan-800 text-white' : 'bg-cyan-100 text-cyan-800 before:content-[attr(data-initials)]',
        )}
      >
        {staff ? <Headset className="size-4" strokeWidth={1.75} /> : null}
      </span>
      <div
        className={cn(
          'max-w-[86%] min-w-0 rounded-lg px-3.5 py-2.5 max-sm:max-w-[92%]',
          own ? 'rounded-br-[4px]' : 'rounded-bl-[4px]',
          staff ? 'bg-cyan-800 text-white [&_button]:focus-visible:outline-cyan-300' : 'border border-border bg-bg text-ink-1',
        )}
      >
        <p className={cn('m-0 mb-1 text-fine font-semibold pointer-coarse:text-body', staff ? 'text-cyan-100' : 'text-ink-2')}>{head}</p>
        {children}
        {at === undefined ? null : (
          <time dateTime={at} className={cn('mt-1.5 block text-right text-caption tabular-nums pointer-coarse:text-body', staff ? 'text-cyan-100' : 'text-ink-3')}>
            {time}
          </time>
        )}
      </div>
    </div>
  )
}

/** Chữ của một tin: giữ xuống dòng người viết gõ. */
export function ChatText({ children }: { children: string }) {
  return <p className="m-0 text-body break-words whitespace-pre-wrap pointer-coarse:text-body-lg">{children}</p>
}
