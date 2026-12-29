import { RotateCcw } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useFormat, useT } from '@/lib/i18n'
import type { Renewal } from './billing-api'

/** Công ty chưa có gói, hoặc gói đã hết hạn (nối backend): nói rõ, và nút phụ gia hạn đúng gói vừa hết khi máy chủ cho gia hạn. */
export function NoPlanCard({ lapsed, renewal, renewing, onRenew }: { lapsed: boolean; renewal: Renewal | null; renewing: boolean; onRenew: (target: Renewal) => void }) {
  const t = useT()
  const format = useFormat()

  function renewalText(target: Renewal): string {
    const plan = target.planName ?? ''
    const lapsed = t('billing.renewal.lapsed', { plan, date: target.expiresAt === null ? '' : format.date(target.expiresAt), amount: format.currency(target.amountVnd) })
    return target.planOnSale ? lapsed : `${lapsed} ${t('billing.renewal.notOnSale', { plan })}`
  }

  return (
    <Card className="grid place-items-center">
      <EmptyState
        compact
        wide={renewal !== null}
        mascot="empty"
        title={t(lapsed ? 'billing.noPlan.lapsedTitle' : 'billing.noPlan.title')}
        description={renewal ? renewalText(renewal) : t(lapsed ? 'billing.noPlan.lapsedDescription' : 'billing.noPlan.description')}
        action={
          renewal ? (
            <Button variant="secondary" loading={renewing} disabled={renewal.pending !== null} onClick={() => onRenew(renewal)}>
              <RotateCcw strokeWidth={1.5} />
              {t('billing.renewal.renew', { plan: renewal.planName ?? '' })}
            </Button>
          ) : undefined
        }
      />
    </Card>
  )
}
