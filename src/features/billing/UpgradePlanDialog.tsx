import { useState } from 'react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useFormat, useT } from '@/lib/i18n'
import type { CurrentSubscription, SubscriptionPlan } from '@/lib/mock-db'
import { remainingMonthsOf } from './plan-months'

export type BillingCycle = 'MONTHLY' | 'YEARLY'

/** Xác nhận đổi sang gói khác (hay từ dùng thử lên gói trả phí) và chọn trả theo tháng hoặc theo năm. Mỗi lần mở bắt đầu ở theo tháng. */
export function UpgradePlanDialog({ plan: upgradePlan, current, isTrial, pending, onClose, onConfirm }: {
  /** Gói đang chọn; `null` là đóng. */
  plan: SubscriptionPlan | null
  current: CurrentSubscription | null
  isTrial: boolean
  pending: boolean
  onClose: () => void
  onConfirm: (cycle: BillingCycle) => void
}) {
  const t = useT()
  const format = useFormat()
  const [upgradeCycle, setUpgradeCycle] = useState<BillingCycle>('MONTHLY')
  const [shown, setShown] = useState(upgradePlan)
  if (shown !== upgradePlan) {
    setShown(upgradePlan)
    if (upgradePlan !== null) setUpgradeCycle('MONTHLY')
  }
  return (
    <ConfirmDialog
      open={upgradePlan !== null}
      onOpenChange={(open) => { if (!open) onClose() }}
      title={t(isTrial ? 'billing.upgradeDialog.trialTitle' : 'billing.upgradeDialog.title', { plan: upgradePlan?.name ?? '' })}
      description={t(isTrial ? 'billing.upgradeDialog.trialDescription' : 'billing.upgradeDialog.description', {
        plan: upgradePlan?.name ?? '',
        currentPlan: current?.plan.name ?? '',
        months: current ? remainingMonthsOf(current.subscription.startedAt, current.subscription.expiresAt) : 0,
      })}
      cancelLabel={t('billing.upgradeDialog.cancel')}
      confirmLabel={t('billing.upgradeDialog.confirm')}
      pending={pending}
      onConfirm={() => onConfirm(upgradeCycle)}
    >
      {upgradePlan ? (
        <div className="flex flex-col gap-3 px-6 pb-5">
          <div className="flex flex-col gap-1.5">
            <span className="text-small font-medium text-ink-2">{t('billing.upgradeDialog.cycleLabel')}</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUpgradeCycle('MONTHLY')}
                className={`flex flex-col items-start gap-0.5 rounded-lg border px-3 py-2.5 text-left transition ${
                  upgradeCycle === 'MONTHLY'
                    ? 'border-cyan-500 bg-cyan-50/60 text-ink-strong ring-1 ring-cyan-500'
                    : 'border-line bg-surface text-ink-2 hover:border-ink-3'
                }`}
              >
                <span className="text-small font-semibold">{t('billing.upgradeDialog.monthly')}</span>
                <span className="text-caption text-ink-3 tabular-nums">{format.currency(upgradePlan.priceVnd)}</span>
              </button>
              <button
                type="button"
                onClick={() => setUpgradeCycle('YEARLY')}
                className={`flex flex-col items-start gap-0.5 rounded-lg border px-3 py-2.5 text-left transition ${
                  upgradeCycle === 'YEARLY'
                    ? 'border-cyan-500 bg-cyan-50/60 text-ink-strong ring-1 ring-cyan-500'
                    : 'border-line bg-surface text-ink-2 hover:border-ink-3'
                }`}
              >
                <span className="text-small font-semibold">{t('billing.upgradeDialog.yearly')}</span>
                <span className="text-caption text-ink-3 tabular-nums">{format.currency(upgradePlan.priceVnd * 12)}</span>
              </button>
            </div>
          </div>
          <p className="m-0 text-small font-medium text-ink-strong tabular-nums">
            {t('billing.upgradeDialog.total', {
              amount: format.currency(upgradeCycle === 'YEARLY' ? upgradePlan.priceVnd * 12 : upgradePlan.priceVnd),
            })}
          </p>
        </div>
      ) : null}
    </ConfirmDialog>
  )
}
