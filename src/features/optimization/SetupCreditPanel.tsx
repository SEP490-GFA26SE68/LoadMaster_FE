import { ChevronDown, Zap } from 'lucide-react'
import { useId } from 'react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { OptimizationCredit } from './optimization-api'
import { useCreditUsageText } from './useCreditUsageText'

/**
 * Phần "Credit" của thẻ tóm tắt (FE-8-05): một lần chạy tốn bao nhiêu, còn bao nhiêu, và nút primary duy nhất của màn ngay dưới. Nút bị chặn
 * thì lý do nằm ngay dưới nút, một chỗ duy nhất (`aria-describedby`; vì credit thì là `alert`). Hạng thuật toán của gói nằm trong phần gập.
 * Gói đã hết hạn (`basicOnly`) vẫn chạy bằng số dư nhưng chỉ ở hạng Cơ bản: câu nói vì sao hiện sẵn; nguồn không còn trả tên gói (`lapsed`)
 * thì vẫn nói số dư thay cho "chưa có gói".
 */
export function SetupCreditPanel({ credit, disabled, blockedReason, onRun }: {
  credit: OptimizationCredit | undefined
  disabled: boolean
  /** Câu lý do khi nút tắt vì còn việc phải sửa; `null` khi nút tắt vì lý do khác (đang chạy, chuyến đã khoá có banner riêng). */
  blockedReason: string | null
  onRun: () => void
}) {
  const t = useT()
  const usageText = useCreditUsageText()
  const reasonId = useId()
  const block = credit?.block ?? null
  return (
    <section aria-label={t('optimization.credit.title')} className="flex flex-col gap-3 p-5">
      {credit === undefined ? null : (
        <p data-credit-usage className={cn('text-body font-medium tabular-nums', block ? 'text-ink-3' : 'text-ink-1')}>
          {credit.planName === null && credit.lapsed !== true ? t('optimization.credit.noPlan') : usageText(credit)}
        </p>
      )}
      <Button variant="primary" className="w-full pointer-coarse:h-14" disabled={disabled} aria-describedby={blockedReason ? reasonId : undefined} onClick={onRun}>
        <Zap strokeWidth={1.75} />
        {t('optimization.run')}
      </Button>
      {blockedReason ? (
        <p id={reasonId} role={block ? 'alert' : undefined} className={cn('text-small font-medium', block ? 'text-warning' : 'text-danger')}>{blockedReason}</p>
      ) : null}
      {credit?.basicOnly ? <p data-credit-basic-only className="text-small text-ink-2">{t('optimization.credit.expiredBasic')}</p> : null}
      {credit === undefined || credit.algorithmTier === null ? null : (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-sm text-small text-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:min-h-14 [&::-webkit-details-marker]:hidden">
            <ChevronDown aria-hidden className="size-4 transition-transform duration-(--dur-fast) group-open:rotate-180" strokeWidth={1.75} />
            {credit.basicOnly || credit.planName === null ? t('optimization.credit.tierNow') : t('optimization.credit.tier', { plan: credit.planName })}
          </summary>
          <div className="mt-2 flex flex-col gap-1 pl-5.5 text-small">
            <p data-algorithm-tier className="font-medium text-ink-1">{t(`optimization.credit.tiers.${credit.algorithmTier}`)}</p>
            <p className="text-ink-3">{t('optimization.credit.tierNote')}</p>
          </div>
        </details>
      )}
    </section>
  )
}
