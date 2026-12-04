import { Boxes, GitCompareArrows, Sparkles, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardTitle } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'
import type { AlgorithmTier, SubscriptionPlan } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import type { PlanFigures } from './plan-figures'
import { publicPlanName, publicTierTag } from './plan-names'
import { PlanCardActions } from './PlanCardActions'
import { PUBLIC_TOUCH_TAG } from './public-chrome'
import { Odometer } from './reveal'
import './pricing.css'

/** Icon của ô "Điểm khác của gói" theo hạng thuật toán. */
const EDGE_ICON: Readonly<Record<AlgorithmTier, LucideIcon>> = { EP_DBLF: Boxes, EP_DBLF_GA: GitCompareArrows, EP_DBLF_GA_AI: Sparkles }

/** Hai dòng số phụ dưới giá: giá mỗi lần tối ưu và số lần chạy lại — chỉ dòng có số. */
function FigureNotes({ figures }: { figures: PlanFigures }) {
  const t = useT()
  const format = useFormat()
  if (figures.perRunVnd === null && figures.reruns === null) return null
  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-body text-ink-2 pointer-coarse:text-body-lg">
      {figures.perRunVnd === null ? null : <li>{t('pricing.figures.perRun', { price: format.currency(figures.perRunVnd) })}</li>}
      {figures.reruns === null ? null : <li>{t('pricing.figures.reruns', { count: figures.reruns })}</li>}
    </ul>
  )
}

/**
 * Thẻ một gói đang bán ở Bảng giá. Từ trên xuống: tên theo hạng (`publicPlanName`, kèm nhãn hạng khi tên không nói hạng), nhãn "Rẻ nhất đủ
 * dùng" khi thanh kéo chỉ ra gói này, nhãn "Giá trị tạm — chờ chốt" khi gói mang cờ tạm; con số lớn "≈ N lần tối ưu 3D mỗi tháng" (hay
 * "Không giới hạn lần tối ưu"); giá tháng kèm giá mỗi lần — mọi số tính bằng `planFigures` từ giá và credit của gói, lăn số một lần
 * (`Odometer`) khi thẻ hiện ra; credit tháng và hạng thuật toán; ô "Điểm khác của gói" (tên thuật toán của hạng); rồi nút. Gói hạng AI có
 * viền gradient AI (`pricing.css`). Thẻ không nâng lên khi rê chuột.
 */
export function PlanCard({ plan, figures, advised, primary }: { plan: SubscriptionPlan; figures: PlanFigures; advised: boolean; primary: boolean }) {
  const t = useT()
  const format = useFormat()
  const name = publicPlanName(plan, t)
  const tierTag = publicTierTag(plan, t)
  const titleId = `plan-${plan.id}`
  const ai = plan.algorithmTier === 'EP_DBLF_GA_AI'
  const EdgeIcon = EDGE_ICON[plan.algorithmTier]

  return (
    <Card
      role="group"
      aria-labelledby={titleId}
      data-advised={advised || undefined}
      className={cn(
        'relative flex h-full flex-col gap-5 p-5 lg:p-6',
        ai && 'plan-card-ai',
        advised && 'ring-2 ring-primary ring-offset-2 ring-offset-app',
      )}
    >
      <div className="flex flex-col items-start gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle as="h2" id={titleId} className="text-h2 leading-7">{name}</CardTitle>
          {tierTag === null ? null : <Badge tone="cyan" shape="tag" className={PUBLIC_TOUCH_TAG}>{tierTag}</Badge>}
        </div>
        {advised || plan.provisional ? (
          <div className="flex flex-wrap gap-2">
            {advised ? <Badge shape="tag" tone="cyan" className={PUBLIC_TOUCH_TAG}>{t('landing.plans.advisor.fits')}</Badge> : null}
            {plan.provisional ? <Badge shape="tag" tone="warning" outlined className={PUBLIC_TOUCH_TAG}>{t('common.provisionalPlan')}</Badge> : null}
          </div>
        ) : null}
      </div>

      {/* Con số lớn của thẻ: số lần tối ưu mỗi tháng */}
      <p className="m-0 flex flex-col text-ink-strong">
        {figures.runs === null ? (
          <span className="font-display text-h2 leading-8 font-bold font-stretch-108%">{t('pricing.figures.unlimited')}</span>
        ) : (
          <>
            <span className="font-display text-figure leading-none font-bold tracking-[-0.02em] tabular-nums font-stretch-108%">
              ≈ <Odometer value={format.integer(figures.runs)} />
            </span>
            <span className="mt-1.5 text-body-lg font-medium text-ink-2">{t('pricing.figures.runsLabel')}</span>
          </>
        )}
      </p>

      <div className="flex flex-col gap-1">
        <p className="m-0 flex flex-wrap items-baseline gap-x-1.5 text-ink-strong">
          <span className="font-display text-[26px] leading-8 font-bold tabular-nums"><Odometer value={format.currency(plan.priceVnd)} delay={120} /></span>
          <span className="text-body text-ink-2 pointer-coarse:text-body-lg">{t('pricing.perMonth')}</span>
        </p>
        <FigureNotes figures={figures} />
      </div>

      {/* Nhãn không xuống dòng; giá trị không vừa bên cạnh thì xuống hàng riêng, căn phải (thẻ hẹp ở điện thoại) */}
      <dl className="m-0 flex flex-col divide-y divide-line-soft border-y border-line-soft text-body pointer-coarse:text-body-lg">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2.5">
          <dt className="whitespace-nowrap text-ink-2">{t('pricing.credits')}</dt>
          <dd className="m-0 ml-auto text-right font-semibold text-ink-strong tabular-nums">
            {plan.monthlyCredits === null ? t('common.unlimitedCredits') : format.integer(plan.monthlyCredits)}
          </dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2.5">
          <dt className="whitespace-nowrap text-ink-2">{t('pricing.algorithm')}</dt>
          <dd className="m-0 ml-auto text-right font-semibold text-ink-strong">{t(`pricing.tiers.${plan.algorithmTier}`)}</dd>
        </div>
      </dl>

      <div className={cn('flex items-start gap-3 rounded-md border p-3.5', ai ? 'plan-edge-ai' : 'border-cyan-200 bg-primary-bg')}>
        <span className={cn('flex size-9 flex-none items-center justify-center rounded-md', ai ? 'bg-azure-50 text-azure-700' : 'bg-bg text-primary')}>
          <EdgeIcon aria-hidden className="size-5" strokeWidth={1.5} />
        </span>
        <div className="flex flex-col gap-0.5">
          <h3 className="m-0 text-small font-medium text-ink-2 pointer-coarse:text-body-lg">{t('pricing.edgeLabel')}</h3>
          <p className="m-0 text-body font-semibold text-ink-strong pointer-coarse:text-body-lg">{t(`pricing.edge.${plan.algorithmTier}`)}</p>
        </div>
      </div>

      <PlanCardActions plan={plan} name={name} primary={primary} />
    </Card>
  )
}
