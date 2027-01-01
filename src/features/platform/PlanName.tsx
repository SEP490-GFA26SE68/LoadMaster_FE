import { useT } from '@/lib/i18n'
import type { PlanTier } from '@/lib/mock-db'
import { tierBesideName } from '@/lib/plan-tier'
import { cn } from '@/lib/utils'

const TIERS: readonly PlanTier[] = ['BASIC', 'PRO', 'ULTIMATE']

/**
 * Tên gói kèm hạng ở các bảng và hộp chi tiết của nền tảng. Hạng chỉ hiện khi tên gói chưa nói hạng đó, viết bằng nhãn đã dịch; hạng lạ
 * của máy chủ thì bỏ, không in mã thô.
 */
export function PlanName({ name, tier, className }: { name: string; tier: string | null; className?: string }) {
  const t = useT()
  const known = TIERS.find((item) => item === tier)
  const label = known === undefined ? null : tierBesideName(name, t(`common.planTiers.${known}`))
  return (
    <span className={cn('flex min-w-0 flex-wrap items-baseline gap-x-2 text-ink-1', className)}>
      <span>{name}</span>
      {label === null ? null : <span className="text-caption text-ink-3">{label}</span>}
    </span>
  )
}
