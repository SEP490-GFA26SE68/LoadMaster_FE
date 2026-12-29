import { Link } from 'react-router'
import { Banner } from '@/components/Banner'
import { Button } from '@/components/ui/Button'
import { useFormat, useT } from '@/lib/i18n'
import type { PendingBanner } from './pending-banner'

/** Thanh toán gói còn chờ: gói, số tiền, hạn và nút Trả (trang thanh toán của app, hoặc địa chỉ của cổng thanh toán). */
export function PendingPaymentBanner({ pending: pendingBanner }: { pending: PendingBanner }) {
  const t = useT()
  const format = useFormat()
  return (
    <Banner
      tone="warning"
      action={
        <Button variant="secondary" size="sm" asChild>
          {pendingBanner.external ? (
            <a href={pendingBanner.to}>{t('billing.pay')}</a>
          ) : (
            <Link to={pendingBanner.to}>{t('billing.pay')}</Link>
          )}
        </Button>
      }
    >
      {t(`billing.pending.${pendingBanner.key}`, {
        plan: pendingBanner.plan,
        amount: format.currency(pendingBanner.amountVnd),
        date: pendingBanner.date === '' ? '' : format.date(pendingBanner.date),
      })}
    </Banner>
  )
}
