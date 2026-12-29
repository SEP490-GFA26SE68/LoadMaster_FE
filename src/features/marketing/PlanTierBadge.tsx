import { TierChip } from '@/components/plan/TierChip'
import { useT } from '@/lib/i18n'
import type { SubscriptionPlan } from '@/lib/mock-db'
import { publicTierTag } from './plan-names'
import { PUBLIC_TOUCH_TAG } from './public-chrome'

/**
 * Nhãn hạng cạnh tên gói ở Bảng giá (`TierChip`; ánh lấp lánh của hạng AI ở `pricing.css`). Chữ là hạng của gói (`publicTierTag`); khi
 * tên gói đã nói hạng (bản tiếng Anh: "Pro") thì chip nói hạng thuật toán ngắn (`pricing.tierShort`) để không lặp chữ.
 */
export function PlanTierBadge({ plan }: { plan: Pick<SubscriptionPlan, 'name' | 'tier' | 'algorithmTier'> }) {
  const t = useT()
  return (
    <TierChip tier={plan.algorithmTier} className={PUBLIC_TOUCH_TAG}>
      {publicTierTag(plan, t) ?? t(`pricing.tierShort.${plan.algorithmTier}`)}
    </TierChip>
  )
}
