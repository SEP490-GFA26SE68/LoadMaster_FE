import type { PlanRestraint } from '@/domain/plan-metrics'
import { useFormat, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/**
 * Giả định của cảnh báo ổn định khi phanh / vào cua, luôn đi cùng số kiện dễ đổ và dễ trượt: gia tốc, khe hở tối đa, và câu nói hệ số ma sát
 * là giả định. Đây là cảnh báo để chèn buộc, không chặn duyệt.
 */
export function RestraintNote({ restraint, className }: { restraint: PlanRestraint; className?: string }) {
  const t = useT()
  const format = useFormat()
  return (
    <p data-restraint-note className={cn('text-pretty', className)}>
      {t('planMetrics.restraint.assumption', {
        braking: format.decimal(restraint.brakingG),
        cornering: format.decimal(restraint.corneringG),
        gap: format.length(restraint.maxGapCm),
      })}{' '}
      {restraint.frictionAssumed ? <>{t('planMetrics.restraint.friction', { friction: format.decimal(restraint.friction) })}{' '}</> : null}
      {t('planMetrics.restraint.advice')}
    </p>
  )
}
