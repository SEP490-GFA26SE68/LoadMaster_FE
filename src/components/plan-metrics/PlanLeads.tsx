import { Check } from 'lucide-react'
import { useT } from '@/lib/i18n'
import type { PlanMetricKey } from '@/lib/plan-metric-rows'

/**
 * Vì sao chọn phương án này: những chỗ nó hơn các phương án khác của lần chạy (`planLeads`). Dấu tích và chữ cùng màu mực — hơn ở một chỉ số
 * không có nghĩa là phương án tốt hơn.
 */
export function PlanLeads({ leads }: { leads: readonly PlanMetricKey[] }) {
  const t = useT()
  if (leads.length === 0) return <p className="text-body text-ink-2">{t('planMetrics.noLead')}</p>
  return (
    <ul data-plan-leads className="m-0 flex list-none flex-col gap-1.5 p-0">
      {leads.map((key) => (
        <li key={key} className="flex items-start gap-2 text-body text-ink-1">
          <Check aria-hidden strokeWidth={1.5} className="mt-0.5 size-4 flex-none text-ink-3" />
          {t(`planMetrics.leadNames.${key}`)}
        </li>
      ))}
    </ul>
  )
}
