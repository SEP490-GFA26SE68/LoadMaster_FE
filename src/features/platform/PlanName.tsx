import { Package, Sparkles, Zap, type LucideIcon } from 'lucide-react'
import '@/components/plan/plan.css'
import { useT } from '@/lib/i18n'
import type { PlanTier } from '@/lib/mock-db'
import { tierBesideName } from '@/lib/plan-tier'
import { cn } from '@/lib/utils'

const TIERS: readonly PlanTier[] = ['BASIC', 'PRO', 'ULTIMATE']

/** Ô icon của hạng, đậm dần từ Cơ bản tới Ultimate; cùng icon với nhãn hạng ở Bảng giá. */
const TIER_MARK: Record<PlanTier, { icon: LucideIcon; tile: string }> = {
  BASIC: { icon: Package, tile: 'bg-cyan-50 text-cyan-700' },
  PRO: { icon: Zap, tile: 'tier-badge-pro' },
  ULTIMATE: { icon: Sparkles, tile: 'bg-cyan-950 text-cyan-300' },
}

function TierMark({ tier }: { tier: PlanTier }) {
  const { icon: Icon, tile } = TIER_MARK[tier]
  return (
    <span aria-hidden className={cn('grid size-7 flex-none place-items-center rounded-md', tile)}>
      <Icon className="size-4" strokeWidth={1.5} />
    </span>
  )
}

/**
 * Tên gói kèm hạng ở các bảng và hộp chi tiết của nền tảng. Hạng chỉ hiện khi tên gói chưa nói hạng đó, viết bằng nhãn đã dịch; hạng lạ
 * của máy chủ thì bỏ, không in mã thô và không có ô icon.
 */
export function PlanName({ name, tier, className }: { name: string; tier: string | null; className?: string }) {
  const t = useT()
  const known = TIERS.find((item) => item === tier)
  const label = known === undefined ? null : tierBesideName(name, t(`common.planTiers.${known}`))
  return (
    <span className={cn('flex min-w-0 items-center gap-2.5 text-ink-1', className)}>
      {known === undefined ? null : <TierMark tier={known} />}
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span>{name}</span>
        {label === null ? null : <span className="text-caption text-ink-3">{label}</span>}
      </span>
    </span>
  )
}
