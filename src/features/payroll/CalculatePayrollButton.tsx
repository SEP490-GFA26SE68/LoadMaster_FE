import { useId } from 'react'

import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'

import { payrollVersionMonth } from './payroll-version-row'

/**
 * "Tính bảng lương" của kỳ đang chọn, chung cho ba tab. Kỳ chưa có mức lương nào áp dụng thì nút mờ kèm lý do ngay dưới,
 * không để bấm rồi mới báo lỗi; mức lương chưa đọc được thì không đoán, để máy chủ trả lời.
 */
export function CalculatePayrollButton({ period, rates, calculated, pending, disabled, onCalculate }: {
  period: string
  rates: readonly { readonly effectiveFrom: string }[] | undefined
  calculated: boolean
  pending: boolean
  disabled: boolean
  onCalculate: () => void
}) {
  const t = useT()
  const reasonId = useId()
  const invalidPeriod = period.length !== 7
  const missingRate = !invalidPeriod && rates !== undefined && !rates.some((rate) => payrollVersionMonth(rate.effectiveFrom) <= period)
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="secondary"
        loading={pending}
        disabled={invalidPeriod || missingRate || disabled || pending}
        aria-describedby={missingRate ? reasonId : undefined}
        onClick={onCalculate}>
        {t(calculated ? 'payroll.recalculate' : 'payroll.calculate')}
      </Button>
      {missingRate ? <p id={reasonId} className="text-small text-ink-2">{t('payroll.rateMissing')}</p> : null}
    </div>
  )
}
