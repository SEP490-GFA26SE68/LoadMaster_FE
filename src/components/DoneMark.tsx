import { Lumo } from '@/components/brand/Lumo'
import type { DoneMoment } from '@/hooks/useDoneMoment'
import { cn } from '@/lib/utils'
import './done-mark.css'

const TONES = {
  /** Xong việc, trên nền trắng. */
  green: { disc: 'fill-green-700', tick: 'stroke-white' },
  /** "Đã duyệt" trên kính tối của Planner: cùng màu với chip Đã duyệt. */
  sky: { disc: 'fill-cyan-400', tick: 'stroke-cyan-950' },
} as const

/**
 * Dấu xong việc dùng chung cho mọi màn: đĩa tròn và nét tích tự vẽ đúng một lần lúc việc vừa xong (`play`), mở lại màn đã xong thì đứng
 * sẵn. Trang trí (`aria-hidden`), chữ bên cạnh nói đủ nghĩa; không chặn thao tác nào và không ai phải chờ nó.
 */
export function DoneMark({ tone = 'green', play = false, onPlayed, className }: Partial<DoneMoment> & {
  tone?: keyof typeof TONES
  className?: string
}) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" data-play={play || undefined} className={cn('done-mark size-6 flex-none', className)}>
      <circle cx="12" cy="12" r="12" className={cn('done-mark-disc', TONES[tone].disc)} />
      <path
        d="M6.8 12.6 10.4 16.1 17.3 8.6"
        pathLength={1}
        strokeDasharray="1.08"
        fill="none"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        onAnimationEnd={onPlayed}
        className={cn('done-mark-tick', TONES[tone].tick)}
      />
    </svg>
  )
}

/** Lumo giơ ngón cái kèm dấu xong ở chân ảnh: một cử chỉ cho kho xếp xong và tài xế giao xong chuyến. */
export function LumoDone({ size = 'md', moment }: { size?: 'sm' | 'md'; moment: DoneMoment }) {
  return (
    <span className="relative flex-none">
      <Lumo pose="done" size={size} />
      <DoneMark {...moment} className="absolute right-0 bottom-0 size-8 rounded-full shadow-[0_0_0_3px_var(--bg)]" />
    </span>
  )
}
