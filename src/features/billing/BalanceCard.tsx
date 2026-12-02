import { Coins } from 'lucide-react'
import { KpiTile } from '@/components/KpiTile'
import { useFormat, useT } from '@/lib/i18n'
import { BILLING_CONSTANTS, type CreditBalance } from '@/lib/mock-db'

/**
 * Số dư credit của công ty (FE-8-03): gói không giới hạn ghi "Không giới hạn" thay vì số, kèm câu nói lần chạy tối ưu không trừ gì;
 * gói khác ghi cách tính (chạy 3D lần đầu dùng 2 credit, chạy lại giữ kiện đã ghim dùng 1). Số lấy từ sổ cái của kho.
 */
/** Giá một lần chạy lại giữ kiện đã ghim, như backend (`CreditServiceImpl.RERUN_OPTIMIZATION_CREDIT_COST`). */
const RERUN_COST = 1

export function BalanceCard({ credit }: { credit: CreditBalance }) {
  const t = useT()
  const format = useFormat()
  return (
    <KpiTile
      label={t('billing.credit.balance')}
      value={credit.unlimited ? t('common.unlimitedCredits') : format.integer(credit.balance)}
      note={credit.unlimited ? t('billing.credit.unlimitedNote') : t('billing.credit.note', { cost: BILLING_CONSTANTS.optimizationCost, rerunCost: RERUN_COST })}
      icon={Coins}
      tone="blue"
    />
  )
}
