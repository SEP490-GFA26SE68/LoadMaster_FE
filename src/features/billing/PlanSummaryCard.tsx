import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'
import type { CurrentSubscription } from '@/lib/mock-db'
import { cn } from '@/lib/utils'
import { BILLING_CAPABILITIES } from './billing-api'
import { CancelPlan } from './CancelPlan'
import { purchasedMonthsOf } from './plan-months'
import { PlanTierHeader } from './PlanTierHeader'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-small text-ink-3">{label}</dt>
      <dd className="m-0 font-medium text-ink-strong tabular-nums">{children}</dd>
    </div>
  )
}

/**
 * Gói hiện tại của công ty (FE-8-03): tên, hạng, trạng thái, ngày bắt đầu và hết hạn, tự gia hạn, giá mỗi tháng. Đầu thẻ mang dáng của
 * hạng (`PlanTierHeader`), gói AI đang dùng thêm viền gradient đứng yên. Credit mỗi tháng nằm ở thẻ Số dư cạnh đó, nên chỉ gói đã hết hạn
 * mới ghi ở đây. Gói còn tự gia hạn có nút phụ Huỷ gói, đã huỷ thì một dòng nói dùng được tới ngày nào (`CancelPlan`); gói hết hạn nói rõ
 * hệ quả bằng một dòng. Nối backend thì công ty tự gia hạn gói đang dùng thêm một kỳ (`onRenew`, nút phụ).
 */
export function PlanSummaryCard({
  current,
  onRenew,
  renewPending = false,
  onRenewYear,
  renewYearPending = false,
  isTrial = false,
}: {
  current: CurrentSubscription
  onRenew?: () => void
  renewPending?: boolean
  onRenewYear?: () => void
  renewYearPending?: boolean
  isTrial?: boolean
}) {
  const t = useT()
  const format = useFormat()
  const { subscription, plan } = current
  const { status } = subscription
  const purchasedMonths = purchasedMonthsOf(subscription.startedAt, subscription.expiresAt)
  const remainingToYear = Math.max(0, 12 - purchasedMonths)
  const canRenew = !isTrial && (onRenew !== undefined || onRenewYear !== undefined) && (status === 'ACTIVE' || (onRenew !== undefined && status === 'EXPIRED'))
  const atMaxYearCap = subscription.status === 'ACTIVE' && remainingToYear <= 0
  return (
    <Card
      role="region"
      aria-labelledby="billing-plan"
      className={cn('flex flex-col', plan.algorithmTier === 'EP_DBLF_GA_AI' && status !== 'EXPIRED' && 'plan-summary-ai')}
    >
      <PlanTierHeader id="billing-plan" plan={plan} status={status} isTrial={isTrial} />
      <div className="flex flex-1 flex-col gap-4 p-4.5">
        <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3">
          <Field label={t('billing.plan.started')}>{format.date(subscription.startedAt)}</Field>
          <Field label={t('billing.plan.expires')}>{format.date(subscription.expiresAt)}</Field>
          {!isTrial && BILLING_CAPABILITIES.autoRenew ? (
            <Field label={t('billing.plan.autoRenew')}>{subscription.autoRenew ? t('billing.plan.autoRenewOn') : t('billing.plan.autoRenewOff')}</Field>
          ) : null}
          {!isTrial ? (
            <Field label={t('billing.plan.price')}>{format.currency(plan.priceVnd)}</Field>
          ) : null}
          {!isTrial && BILLING_CAPABILITIES.contractRenewal && subscription.status === 'ACTIVE' && remainingToYear > 0 ? (
            <Field label={t('billing.plan.yearlyPrice')}>{format.currency(plan.priceVnd * remainingToYear)}</Field>
          ) : null}
          {!isTrial && status === 'EXPIRED' ? (
            <Field label={t('billing.plan.credits')}>{plan.monthlyCredits === null ? t('common.unlimitedCredits') : format.integer(plan.monthlyCredits)}</Field>
          ) : null}
        </dl>
        {isTrial && subscription.status !== 'EXPIRED' ? (
          <p className="m-0 text-small text-ink-2">{t('billing.plan.trialNote', { date: format.date(subscription.expiresAt) })}</p>
        ) : null}
        {subscription.status === 'EXPIRED' ? (
          <p className="m-0 text-small text-ink-2">{t('billing.plan.expiredNote')}</p>
        ) : null}
        <CancelPlan current={current} isTrial={isTrial}>
          {canRenew ? (
            <>
              {onRenew ? <Button variant="secondary" disabled={atMaxYearCap} loading={renewPending} onClick={onRenew}>{t('billing.plan.renew')}</Button> : null}
              {onRenewYear ? <Button variant="secondary" disabled={atMaxYearCap} loading={renewYearPending} onClick={onRenewYear}>{t('billing.plan.renewYear')}</Button> : null}
            </>
          ) : null}
        </CancelPlan>
      </div>
    </Card>
  )
}
