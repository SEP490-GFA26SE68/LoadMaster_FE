import { TriangleAlert } from 'lucide-react'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { PlanUnfit } from '@/types/plan-unfit'

/** Số mã kiện ghi ra cho mỗi lý do; phần còn lại thành "và n kiện khác". */
const SHOWN_CODES = 5

/**
 * Phương án thiếu kiện: xe không chứa hết, hay chưa tìm ra cách xếp hết trong thời gian tính; số kiện chưa xếp và từng lý do kèm mã kiện in
 * trên nhãn (`codes`: mã số của máy chủ → mã in; kiện không tra được mã thì chỉ đếm). `tone="dark"`: đặt trên nền tối của Planner.
 */
export function PlanUnfitNotice({ unfit, unplacedCount, codes, tone = 'light', className }: {
  unfit: PlanUnfit
  unplacedCount: number
  codes: ReadonlyMap<string, string>
  tone?: 'light' | 'dark'
  className?: string
}) {
  const t = useT()
  const dark = tone === 'dark'
  const packagesLine = (ids: readonly string[]) => {
    const known = ids.flatMap((id) => codes.get(id) ?? [])
    if (known.length === 0) return null
    const shown = known.slice(0, SHOWN_CODES).join(', ')
    const rest = ids.length - Math.min(known.length, SHOWN_CODES)
    return rest > 0 ? t('planMetrics.unfit.packagesMore', { codes: shown, count: rest }) : t('planMetrics.unfit.packages', { codes: shown })
  }
  return (
    <div data-plan-unfit={unfit.kind}
      className={cn('flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-small',
        dark ? 'border-border-dark bg-canvas-2 text-glass-dark-text' : 'border-badge-warning-border bg-badge-warning-bg text-ink-1', className)}>
      <TriangleAlert className={cn('mt-0.5 size-4 flex-none', dark ? 'text-highlight' : 'text-warning')} strokeWidth={1.5} aria-hidden />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-semibold">{t('planMetrics.unfit.heading')} · {t('planMetrics.unfit.unplaced', { count: unplacedCount })}</p>
        <p>{t(`planMetrics.unfit.kinds.${unfit.kind}`)}</p>
        {unfit.reasons.length > 0 ? (
          <ul className="m-0 flex list-disc flex-col gap-0.5 pl-4">
            {unfit.reasons.map(({ code, packageIds }) => {
              const line = packagesLine(packageIds)
              return <li key={code}>{t(`planMetrics.unfit.reasons.${code}`)}{line ? <> {line}</> : null}</li>
            })}
          </ul>
        ) : null}
        <p>{t('planMetrics.unfit.notApprovable')}</p>
      </div>
    </div>
  )
}
