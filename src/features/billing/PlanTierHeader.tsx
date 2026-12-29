import type { ReactNode } from 'react'
import { TierChip } from '@/components/plan/TierChip'
import { Badge, type BadgeDot, type BadgeTone } from '@/components/ui/Badge'
import { CardTitle } from '@/components/ui/Card'
import { useT } from '@/lib/i18n'
import type { AlgorithmTier, SubscriptionPlan, SubscriptionStatus } from '@/lib/mock-db'
import { tierBesideName } from '@/lib/plan-tier'
import { cn } from '@/lib/utils'
import './plan-summary.css'

/** Chip cho trạng thái cần để ý; gói đang hiệu lực chỉ có chữ. */
const STATUS_LOOK: Record<Exclude<SubscriptionStatus, 'ACTIVE'>, { tone: BadgeTone; dot: BadgeDot }> = {
  CANCELLED: { tone: 'warning', dot: 'ring' },
  EXPIRED: { tone: 'danger', dot: 'solid' },
}

/** Dáng của băng theo hạng thuật toán; `dark`: chữ trắng. */
const BAND: Record<AlgorithmTier, { readonly band: string; readonly dark: boolean }> = {
  EP_DBLF: { band: 'bg-cyan-50 border-b border-cyan-200', dark: false },
  EP_DBLF_GA: { band: 'plan-head-pro', dark: true },
  EP_DBLF_GA_AI: { band: 'plan-head-ai', dark: true },
}
const PLAIN = { band: 'bg-surface border-b border-line-soft', dark: false }

/**
 * Băng đầu thẻ "Gói hiện tại": tên gói, chip hạng và trạng thái trên màu của hạng — Cơ bản tint cyan, Chuyên nghiệp gradient cyan → azure,
 * AI nền tối. Gói đã hết hạn, hay hạng app không biết, thì băng xám và không có chip: hạng đó không còn dùng được. Tên gói đã nói hạng
 * thì chip nói hạng thuật toán, để không thành "Pro Pro".
 */
export function PlanTierHeader({ id, plan, status, isTrial }: { id: string; plan: SubscriptionPlan; status: SubscriptionStatus; isTrial: boolean }): ReactNode {
  const t = useT()
  const live = status !== 'EXPIRED' && plan.algorithmTier in BAND
  const { band, dark } = live ? BAND[plan.algorithmTier] : PLAIN
  const chip = live ? (tierBesideName(plan.name, t(`common.planTiers.${plan.tier}`)) ?? t(`pricing.tierShort.${plan.algorithmTier}`)) : null
  return (
    <div data-tier={live ? plan.algorithmTier : undefined} className={cn('flex flex-col gap-2 rounded-t-[inherit] px-4.5 pt-3.5 pb-4', band)}>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
        <CardTitle as="h2" id={id} className={cn(dark && 'text-white')}>{t('billing.plan.title')}</CardTitle>
        {isTrial ? (
          <Badge tone="warning" dot="ring">{t('billing.plan.status.TRIAL')}</Badge>
        ) : status === 'ACTIVE' ? (
          <span className={dark ? 'text-white' : 'text-text-2'}>{t('billing.plan.status.ACTIVE')}</span>
        ) : (
          <Badge tone={STATUS_LOOK[status].tone} dot={STATUS_LOOK[status].dot}>{t(`billing.plan.status.${status}`)}</Badge>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className={cn('min-w-0 font-display text-h1 font-bold break-words font-stretch-112%', dark ? 'text-white' : 'text-ink-strong')}>{plan.name}</span>
        {chip === null ? null : <TierChip tier={plan.algorithmTier} onColor className={cn(!dark && 'bg-white')}>{chip}</TierChip>}
      </div>
    </div>
  )
}
