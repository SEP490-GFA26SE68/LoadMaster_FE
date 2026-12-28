import { Coins } from 'lucide-react'
import { KpiTile } from '@/components/KpiTile'
import { Badge } from '@/components/ui/Badge'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { useFormat, useT } from '@/lib/i18n'
import type { CreditBalance } from '@/lib/mock-db'
import type { TopUpTerms } from './billing-api'

/**
 * Số dư credit của công ty (FE-8-03): số còn lại trên mức của kỳ kèm thanh; tới ngưỡng sắp hết thì thanh hổ phách và có chữ. Credit nạp
 * thêm có thể đưa số dư quá mức của kỳ: thanh đầy, số vẫn là số dư. Gói không giới hạn ghi "Không giới hạn", không thanh. Giá một lần
 * chạy (và chạy lại khi nguồn có) đọc từ bảng giá đang áp dụng, chưa đọc được thì không ghi gì.
 */
export function BalanceCard({ credit, monthlyCredits, terms }: {
  credit: CreditBalance
  /** Credit gói cấp cho kỳ đang chạy; `null` khi không giới hạn, chưa có gói hoặc gói đã hết hạn. */
  monthlyCredits: number | null
  terms: TopUpTerms | undefined
}) {
  const t = useT()
  const format = useFormat()
  const cost = terms && (terms.rerunCost === null
    ? t('billing.credit.note', { cost: terms.runCost })
    : t('billing.credit.noteWithRerun', { cost: terms.runCost, rerunCost: terms.rerunCost }))
  if (credit.unlimited) {
    return <KpiTile label={t('billing.credit.balance')} value={t('common.unlimitedCredits')} note={t('billing.credit.unlimitedNote')} icon={Coins} />
  }
  const quota = monthlyCredits !== null && monthlyCredits > 0 ? monthlyCredits : null
  const low = quota !== null && terms != null && terms.lowThreshold !== null && credit.balance <= terms.lowThreshold
  return (
    <KpiTile
      label={t('billing.credit.balance')}
      value={format.integer(credit.balance)}
      unit={quota === null ? undefined : t('billing.credit.ofPeriod', { credits: format.integer(quota) })}
      badge={low ? <Badge tone="warning">{t('billing.credit.low')}</Badge> : undefined}
      meter={quota === null ? undefined : (
        <ProgressBar
          name={t('billing.credit.periodMeter')}
          value={Math.round((credit.balance / quota) * 100)}
          tone={low ? 'warning' : 'primary'}
          className="my-1"
        />
      )}
      note={cost}
      icon={Coins}
      tone={low ? 'amber' : 'blue'}
    />
  )
}
