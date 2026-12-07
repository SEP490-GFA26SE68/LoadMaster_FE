import { Sparkles, Zap } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { useT } from '@/lib/i18n'
import type { SubscriptionPlan } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import { publicTierTag } from './plan-names'
import { PUBLIC_TOUCH_TAG } from './public-chrome'

/** Chip hai hạng trên — viên thuốc, chữ đậm, icon nhỏ; màu và ánh lấp lánh ở `pricing.css`. */
const RAISED = 'inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-fine font-semibold whitespace-nowrap [&_svg]:size-3.5'

/**
 * Nhãn hạng cạnh tên gói ở Bảng giá, ba cấp nhìn khác nhau: Cơ bản là nhãn tint cyan đơn giản; Chuyên nghiệp là chip gradient cyan →
 * azure kèm `Zap`; Toàn diện AI là chip gradient AI kèm `Sparkles` và ánh lấp lánh quét qua (`.tier-badge-ai`). Chữ là hạng của gói
 * (`publicTierTag`); khi tên gói đã nói hạng (bản tiếng Anh: "Pro") thì chip nói hạng thuật toán ngắn (`pricing.tierShort`) để không
 * lặp chữ.
 */
export function PlanTierBadge({ plan }: { plan: Pick<SubscriptionPlan, 'name' | 'tier' | 'algorithmTier'> }) {
  const t = useT()
  const text = publicTierTag(plan, t) ?? t(`pricing.tierShort.${plan.algorithmTier}`)
  if (plan.algorithmTier === 'EP_DBLF_GA_AI') {
    return (
      <span className={cn(RAISED, 'tier-badge-ai', PUBLIC_TOUCH_TAG)}>
        <Sparkles aria-hidden strokeWidth={1.75} />
        {text}
      </span>
    )
  }
  if (plan.algorithmTier === 'EP_DBLF_GA') {
    return (
      <span className={cn(RAISED, 'tier-badge-pro', PUBLIC_TOUCH_TAG)}>
        <Zap aria-hidden strokeWidth={1.75} />
        {text}
      </span>
    )
  }
  return <Badge tone="cyan" shape="tag" className={PUBLIC_TOUCH_TAG}>{text}</Badge>
}
