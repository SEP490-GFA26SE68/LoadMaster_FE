import { Coins } from 'lucide-react'
import { KpiTile } from '@/components/KpiTile'
import { useFormat, useT } from '@/lib/i18n'
import type { CreditBalance } from '@/lib/mock-db'
import { useTopUpTermsQuery } from './useBillingQuery'

/**
 * Số dư credit của công ty (FE-8-03): gói không giới hạn ghi "Không giới hạn" thay vì số, kèm câu nói lần chạy tối ưu không trừ gì;
 * gói khác ghi giá một lần chạy, và giá chạy lại khi nguồn có — đọc từ bảng giá đang áp dụng, chưa đọc được thì không ghi gì.
 */
export function BalanceCard({ credit }: { credit: CreditBalance }) {
  const t = useT()
  const format = useFormat()
  const terms = useTopUpTermsQuery().data
  const cost = terms && (terms.rerunCost === null
    ? t('billing.credit.note', { cost: terms.runCost })
    : t('billing.credit.noteWithRerun', { cost: terms.runCost, rerunCost: terms.rerunCost }))
  return (
    <KpiTile
      label={t('billing.credit.balance')}
      value={credit.unlimited ? t('common.unlimitedCredits') : format.integer(credit.balance)}
      note={credit.unlimited ? t('billing.credit.unlimitedNote') : cost}
      icon={Coins}
      tone="blue"
    />
  )
}
