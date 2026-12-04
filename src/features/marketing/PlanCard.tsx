import { AlertTriangle, Boxes, GitCompareArrows, Sparkles, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { useFormat, useT } from '@/lib/i18n'
import type { AlgorithmTier, SubscriptionPlan } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import type { PlanFigures } from './plan-figures'
import type { PlanLoad } from './plan-load'
import { adviceVoice, publicPlanName } from './plan-names'
import { PlanCardActions } from './PlanCardActions'
import { PlanTierBadge } from './PlanTierBadge'
import { PlanTruck, type TruckEnter } from './PlanTruck'
import { PUBLIC_TOUCH_TAG } from './public-chrome'
import { Odometer } from './reveal'
import { useInViewAttr } from './useInViewAttr'
import './pricing.css'

/** Icon của ô hạng thuật toán. */
const EDGE_ICON: Readonly<Record<AlgorithmTier, LucideIcon>> = { EP_DBLF: Boxes, EP_DBLF_GA: GitCompareArrows, EP_DBLF_GA_AI: Sparkles }

/** Chữ dưới thùng xe: mức dùng credit theo số lần chạy trên thanh kéo (trái) và credit tháng của gói (phải). */
function LoadCaption({ load, credits, dark }: { load: PlanLoad; credits: number | null; dark: boolean }) {
  const t = useT()
  const over = load.kind === 'over'
  const text =
    load.kind === 'unlimited'
      ? t('pricing.load.unlimited')
      : load.kind === 'over'
        ? t('pricing.load.over', { credits: load.needed })
        : load.tiny
          ? t('pricing.load.tiny')
          : t('pricing.load.used', { percent: load.percent })
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-body pointer-coarse:text-body-lg">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 font-semibold',
          over ? (dark ? 'text-amber-200' : 'text-warning') : dark ? 'text-sky-text' : 'text-ink-strong',
        )}
      >
        {over ? <AlertTriangle aria-hidden className="size-4 flex-none" strokeWidth={1.75} /> : null}
        {text}
      </span>
      {credits === null ? null : (
        <span className={cn('tabular-nums', dark ? 'text-sky-text-2' : 'text-ink-3')}>{t('pricing.load.capacity', { credits })}</span>
      )}
    </div>
  )
}

/**
 * Thẻ một gói ở Bảng giá — mỗi gói là một thùng xe. Năm hàng, thẳng nhau giữa các thẻ nhờ subgrid của lưới (`.plan-grid`, `pricing.css`):
 * tên (kèm nhãn hạng, nhãn gói gợi ý theo hạng — `adviceVoice`, "Giá trị tạm — chờ chốt"); thùng xe lấp kiện theo credit cần ÷ credit tháng (`PlanTruck`) cùng
 * dòng chữ nói đúng con số; số lớn "≈ N lần tối ưu 3D mỗi tháng" (lăn số một lần) và giá; ô hạng thuật toán; nút. Gói hạng AI là thẻ tối
 * có viền gradient AI xoay chậm khi thẻ ở trong khung nhìn (`useInViewAttr`, `pricing.css`). Thẻ không nâng khi rê chuột. `enter` / `delay`: cách kiện hiện ra (`PlanTruck`).
 */
export function PlanCard({ plan, figures, load, advised, primary, enter, delay }: {
  plan: SubscriptionPlan
  figures: PlanFigures
  load: PlanLoad
  advised: boolean
  primary: boolean
  enter: TruckEnter
  delay: number
}) {
  const t = useT()
  const format = useFormat()
  const name = publicPlanName(plan, t)
  const inViewRef = useInViewAttr<HTMLDivElement>()
  const titleId = `plan-${plan.id}`
  const ai = plan.algorithmTier === 'EP_DBLF_GA_AI'
  const EdgeIcon = EDGE_ICON[plan.algorithmTier]
  const strong = ai ? 'text-sky-text' : 'text-ink-strong'
  const soft = ai ? 'text-sky-text-2' : 'text-ink-2'

  return (
    <div
      ref={ai ? inViewRef : undefined}
      role="group"
      aria-labelledby={titleId}
      data-advised={advised || undefined}
      className={cn(
        'relative flex flex-col gap-5 rounded-lg border border-border bg-bg p-5 shadow-card lg:p-6',
        ai && 'plan-card-ai plan-card-dark',
        advised && 'border-primary ring-2 ring-primary',
      )}
    >
      {/* 1 — tên và nhãn */}
      <div className="flex flex-col items-start gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id={titleId} className={cn('m-0 font-display text-h2 leading-7 font-[650] font-stretch-106%', strong)}>{name}</h2>
          <PlanTierBadge plan={plan} />
        </div>
        {advised || plan.provisional ? (
          <div className="flex flex-wrap gap-2">
            {advised ? <Badge shape="tag" tone="cyan" className={PUBLIC_TOUCH_TAG}>{t(`landing.plans.advisor.fits.${adviceVoice(plan)}`)}</Badge> : null}
            {plan.provisional ? <Badge shape="tag" tone="warning" outlined className={PUBLIC_TOUCH_TAG}>{t('common.provisionalPlan')}</Badge> : null}
          </div>
        ) : null}
      </div>

      {/* 2 — thùng xe và mức dùng credit */}
      <div className="flex flex-col gap-2">
        <PlanTruck load={load} enter={enter} delay={delay} overlay={load.kind === 'unlimited' ? t('pricing.load.overlay') : undefined} />
        <LoadCaption load={load} credits={plan.monthlyCredits} dark={ai} />
      </div>

      {/* 3 — số lần tối ưu mỗi tháng và giá */}
      <div className="flex flex-col gap-3">
        <p className={cn('m-0 flex flex-col', strong)}>
          {figures.runs === null ? (
            <span className="font-display text-h2 leading-8 font-bold font-stretch-108%">{t('pricing.figures.unlimited')}</span>
          ) : (
            <>
              <span className="font-display text-figure leading-none font-bold tracking-[-0.02em] tabular-nums font-stretch-108%">
                ≈ <Odometer value={format.integer(figures.runs)} />
              </span>
              <span className={cn('mt-1.5 text-body-lg font-medium', soft)}>{t('pricing.figures.runsLabel')}</span>
            </>
          )}
        </p>
        <p className={cn('m-0 flex flex-wrap items-baseline gap-x-1.5', strong)}>
          <span className="font-display text-[26px] leading-8 font-bold tabular-nums">{format.currency(plan.priceVnd)}</span>
          <span className={cn('text-body pointer-coarse:text-body-lg', soft)}>{t('pricing.perMonth')}</span>
          {figures.perRunVnd === null ? null : (
            <span className={cn('basis-full text-body pointer-coarse:text-body-lg', soft)}>
              {t('pricing.figures.perRun', { price: format.currency(figures.perRunVnd) })}
            </span>
          )}
        </p>
      </div>

      {/* 4 — hạng thuật toán, câu ngắn tối đa hai dòng */}
      <div className={cn('flex items-start gap-3 rounded-md border p-3.5', ai ? 'plan-edge-ai' : 'border-line-soft bg-surface')}>
        <span className={cn('flex size-9 flex-none items-center justify-center rounded-md', ai ? 'bg-cyan-900 text-cyan-200' : 'bg-tint-blue text-tint-blue-fg')}>
          <EdgeIcon aria-hidden className="size-5" strokeWidth={1.5} />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className={cn('m-0 text-small font-medium pointer-coarse:text-body-lg', soft)}>
            {t('pricing.edgeLabel')} · <span className={cn('font-semibold', strong)}>{t(`pricing.tiers.${plan.algorithmTier}`)}</span>
          </h3>
          <p className={cn('m-0 text-body pointer-coarse:text-body-lg', strong)}>{t(`pricing.edge.${plan.algorithmTier}`)}</p>
        </div>
      </div>

      {/* 5 — nút */}
      <PlanCardActions plan={plan} name={name} primary={primary} dark={ai} />
    </div>
  )
}
