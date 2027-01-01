import { Check, Headset, Hourglass, Lock, Reply, type LucideIcon } from 'lucide-react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { TicketTurn } from './ticket-view'

const LOOK: Record<TicketTurn, { icon: LucideIcon; className: string }> = {
  support: { icon: Reply, className: 'bg-amber-500 text-on-primary' },
  requester: { icon: Hourglass, className: 'bg-tint-azure text-tint-azure-fg' },
  handling: { icon: Headset, className: 'bg-tint-azure text-tint-azure-fg' },
  other: { icon: Lock, className: 'bg-tint-slate text-tint-slate-fg' },
  done: { icon: Check, className: 'bg-tint-slate text-tint-slate-fg' },
}

/**
 * Dấu "lượt của ai" ở đầu dòng của `/ho-tro`. Chỉ yêu cầu đang chờ người xem trả lời có ô hổ phách đặc; các trường hợp còn lại là ô nhạt,
 * nên lướt bảng là thấy ngay việc của mình. Nghĩa nằm ở icon và tên truy cập, không chỉ ở màu.
 */
export function TicketTurnMark({ turn }: { turn: TicketTurn }) {
  const t = useT()
  const { icon: Icon, className } = LOOK[turn]
  const label = t(`support.page.turns.${turn}`)
  return (
    <span role="img" aria-label={label} title={label} className={cn('grid size-9 flex-none place-items-center rounded-md', className)}>
      <Icon aria-hidden className="size-4.5" strokeWidth={turn === 'support' ? 2 : 1.5} />
    </span>
  )
}
