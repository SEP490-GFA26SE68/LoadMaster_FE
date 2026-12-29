import { Sparkles, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import type { AlgorithmTier } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import './plan.css'

/** Chip hai hạng trên — viên thuốc, chữ đậm, icon nhỏ; màu ở `plan.css`. */
const RAISED = 'inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-fine font-semibold whitespace-nowrap [&_svg]:size-3.5'

/**
 * Chip hạng của gói cước, ba cấp nhìn khác nhau: hạng thuật toán cơ bản là nhãn tint cyan, nâng cao là chip gradient cyan → azure kèm
 * `Zap`, AI là chip gradient AI kèm `Sparkles`. Chữ do nơi gọi đưa. `onColor`: chip hạng nâng cao đứng trên nền gradient cùng màu thì
 * thành chip kính để còn thấy.
 */
export function TierChip({ tier, onColor = false, className, children }: { tier: AlgorithmTier; onColor?: boolean; className?: string; children: ReactNode }) {
  if (tier === 'EP_DBLF_GA_AI') {
    return (
      <span className={cn(RAISED, 'tier-badge-ai', className)}>
        <Sparkles aria-hidden strokeWidth={1.75} />
        {children}
      </span>
    )
  }
  if (tier === 'EP_DBLF_GA') {
    return (
      <span className={cn(RAISED, onColor ? 'tier-badge-glass' : 'tier-badge-pro', className)}>
        <Zap aria-hidden strokeWidth={1.75} />
        {children}
      </span>
    )
  }
  return <Badge tone="cyan" shape="tag" className={className}>{children}</Badge>
}
