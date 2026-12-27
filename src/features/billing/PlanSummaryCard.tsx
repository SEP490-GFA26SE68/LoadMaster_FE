import type { ReactNode } from 'react'
import { Badge, type BadgeDot, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardActions, CardHeader, CardTitle } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'
import type { CurrentSubscription, SubscriptionStatus } from '@/lib/mock-db'
import { tierBesideName } from '@/lib/plan-tier'
import { BILLING_CAPABILITIES } from './billing-api'

/** Gói đang dùng là xanh lá, đã huỷ nhưng còn hiệu lực là hổ phách (sắp hết), đã hết hạn là đỏ (chặn chạy tối ưu). */
/** Chip cho trạng thái cần để ý; gói đang hiệu lực chỉ có chữ. */
const STATUS_LOOK: Record<Exclude<SubscriptionStatus, 'ACTIVE'>, { tone: BadgeTone; dot: BadgeDot }> = {
  CANCELLED: { tone: 'warning', dot: 'ring' },
  EXPIRED: { tone: 'danger', dot: 'solid' },
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-small text-ink-3">{label}</dt>
      <dd className="m-0 font-medium text-ink-strong tabular-nums">{children}</dd>
    </div>
  )
}

/**
 * Gói hiện tại của công ty (FE-8-03): tên, hạng, nhãn "Giá trị tạm" khi gói mang cờ tạm, trạng thái, ngày bắt đầu và hết hạn, tự gia hạn,
 * giá và credit mỗi tháng. Không có nút Huỷ gói (đã bỏ: gói trả phí tự hết hạn khi không gia hạn, đổi gói thì nâng hạng ở thẻ Chọn gói);
 * gói đã huỷ (chỉ còn ở kho mẫu) hay hết hạn nói rõ hệ quả bằng một dòng. Nối backend thì công ty tự gia hạn gói đang dùng thêm một kỳ
 * (`onRenew`, nút phụ).
 */
export function purchasedMonthsOf(startedAt: string, expiresAt: string): number {
  const start = new Date(startedAt)
  const end = new Date(expiresAt)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1
  const months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth())
  if (months > 0) return months
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / (30 * 86_400_000)))
}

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
  const tier = tierBesideName(plan.name, t(`common.planTiers.${plan.tier}`))
  const purchasedMonths = purchasedMonthsOf(subscription.startedAt, subscription.expiresAt)
  const remainingToYear = Math.max(0, 12 - purchasedMonths)
  const atMaxYearCap = subscription.status === 'ACTIVE' && remainingToYear <= 0
  return (
    <Card role="region" aria-labelledby="billing-plan">
      <CardHeader>
        <CardTitle as="h2" id="billing-plan">{t('billing.plan.title')}</CardTitle>
        <CardActions>
          {isTrial ? (
            <Badge tone="warning" dot="ring">{t('billing.plan.status.TRIAL')}</Badge>
          ) : status === 'ACTIVE' ? (
            <span className="text-text-2">{t('billing.plan.status.ACTIVE')}</span>
          ) : (
            <Badge tone={STATUS_LOOK[status].tone} dot={STATUS_LOOK[status].dot}>{t(`billing.plan.status.${status}`)}</Badge>
          )}
        </CardActions>
      </CardHeader>
      <div className="flex flex-col gap-4 p-4.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-h2 leading-7 font-bold text-ink-strong font-stretch-112%">{plan.name}</span>
          {tier === null ? null : <Badge tone="cyan" shape="tag">{tier}</Badge>}
          {plan.provisional ? <Badge shape="tag" tone="warning" outlined>{t('common.provisionalPlan')}</Badge> : null}
        </div>
        <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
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
          {!isTrial ? (
            <Field label={t('billing.plan.credits')}>{plan.monthlyCredits === null ? t('common.unlimitedCredits') : format.integer(plan.monthlyCredits)}</Field>
          ) : null}
        </dl>
        {isTrial && subscription.status !== 'EXPIRED' ? (
          <p className="m-0 text-small text-ink-2">{t('billing.plan.trialNote', { date: format.date(subscription.expiresAt) })}</p>
        ) : null}
        {!isTrial && subscription.status === 'CANCELLED' ? (
          <p className="m-0 text-small text-ink-2">{t('billing.plan.cancelledNote', { date: format.date(subscription.expiresAt) })}</p>
        ) : null}
        {subscription.status === 'EXPIRED' ? (
          <p className="m-0 text-small text-ink-2">{t('billing.plan.expiredNote')}</p>
        ) : null}
        {!isTrial && (subscription.status === 'ACTIVE' || (onRenew && subscription.status === 'EXPIRED')) ? (
          <div className="flex flex-wrap gap-2">
            {onRenew ? <Button variant="secondary" disabled={atMaxYearCap} loading={renewPending} onClick={onRenew}>{t('billing.plan.renew')}</Button> : null}
            {onRenewYear ? <Button variant="secondary" disabled={atMaxYearCap} loading={renewYearPending} onClick={onRenewYear}>{t('billing.plan.renewYear')}</Button> : null}
          </div>
        ) : null}
      </div>
    </Card>
  )
}
