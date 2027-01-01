import { Badge } from '@/components/ui/Badge'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { DockPlans } from './dock-plans'
import { DARK_RAIL } from './dark-rail'
import { MockTag } from './MockTag'

/** Phương án của lần tối ưu đang dùng: xếp được bao nhiêu kiện, lấp đầy bao nhiêu, phương án nào đã duyệt. */
export function DockPlanList({ plans, isError, className }: { plans: DockPlans | null; isError: boolean; className?: string }) {
  const t = useT()
  const format = useFormat()
  if (!isError && !plans?.plans.length) return null
  return (
    <section aria-labelledby="dock-plans" className={cn('dock-plans @container', className)}>
      <h3 id="dock-plans" className="pb-3 font-display text-h3 font-[650] text-cyan-200">{t('dockYard.focus.plans')}</h3>
      {isError ? <p role="status" className="border-t border-border-dark py-4 text-body text-sky-text-2 max-lg:text-body-lg">{t('dockYard.focus.plansError')}</p> : null}
      <ul className="border-b border-border-dark empty:hidden">
        {(plans?.plans ?? []).map((plan) => (
          <li key={plan.id} className="grid gap-x-6 gap-y-2 border-t border-border-dark py-4 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @lg:items-center">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <span className="font-display text-h3 font-[650] text-sky-text">{plan.label === null ? t('dockYard.focus.singlePlan') : t('dockYard.focus.plan', { label: plan.label })}</span>
                {plan.approved ? <Badge shape="tag" tone="cyan">{t('dockYard.focus.approved')}</Badge> : null}
                {plan.stale ? <Badge shape="tag" tone="warning" outlined>{t('dockYard.focus.stale')}</Badge> : null}
                {plan.isMockResult ? <MockTag /> : null}
              </p>
              {plan.objective === null ? null : <p className="mt-0.5 text-body text-sky-text-2 max-lg:text-body-lg">{t(`runs.objectives.${plan.objective}`)}</p>}
            </div>
            <div className="flex flex-col gap-1.5 text-body text-sky-text-2 tabular-nums max-lg:text-body-lg">
              <p className="flex flex-wrap justify-between gap-x-4">
                <span>{t('dockYard.focus.placed', { placed: format.integer(plan.placed), total: format.integer(plan.total) })}</span>
                {plan.volumePercent === null ? null : <span>{t('dockYard.focus.volume', { percent: format.percent(plan.volumePercent) })}</span>}
              </p>
              {plan.volumePercent === null ? null : (
                <ProgressBar name={t('dockYard.focus.volume', { percent: format.percent(plan.volumePercent) })} value={plan.volumePercent} className={DARK_RAIL} />
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
