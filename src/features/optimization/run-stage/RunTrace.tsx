import { memo, useMemo } from 'react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useFormat, useT } from '@/lib/i18n'
import { stepPath, traceSeries, type RunSample } from './run-trace'

const WIDTH = 560
const HEIGHT = 40

/**
 * Đường kết quả theo thời gian: một đại lượng — số kiện khi chưa xếp đủ, chiều dài đã dùng khi đã đủ. Chỗ của nó luôn có sẵn để hộp không
 * nhảy khi đường hiện ra; chưa có cách nào tốt hơn thì nói đúng như vậy (việc bình thường, không phải cảnh báo). Hình `aria-hidden`, nội
 * dung là câu tóm tắt cho trình đọc màn hình.
 */
export const RunTrace = memo(function RunTrace({ samples, total, untilMs, evaluations }: {
  samples: readonly RunSample[]
  total: number | null
  /** Mốc của lần đọc gần nhất. */
  untilMs: number
  evaluations: number | null
}) {
  const t = useT()
  const format = useFormat()
  const still = usePrefersReducedMotion()
  const series = useMemo(() => traceSeries(samples, total ?? 0), [samples, total])
  const latest = samples[samples.length - 1]
  const complete = latest?.placed != null && total !== null && latest.placed >= total
  if (series === null) {
    if (evaluations === null || evaluations === 0 || !complete) return null
    return <p data-run-no-better className="m-0 text-small text-ink-2">{t('serverRun.live.noBetter', { count: evaluations })}</p>
  }
  const text = (value: number) => (series.metric === 'placed' ? format.integer(value) : format.length(value))
  const from = text(series.points[0]!.value)
  const to = text(series.points[series.points.length - 1]!.value)
  const key = series.metric === 'placed' ? 'placed' : 'length'
  const seconds = Math.round(untilMs / 1000)
  return (
    <figure data-run-trace={series.metric} className="m-0 flex flex-col gap-1.5">
      <figcaption className="flex items-baseline justify-between gap-3 text-small text-ink-2">
        <span>{t(`serverRun.trace.${key}`)}</span>
        <span aria-hidden className="font-mono whitespace-nowrap text-ink-1 tabular-nums">{from} → {to}</span>
        <span className="sr-only">{t(`serverRun.trace.${key}Summary`, { seconds: format.integer(seconds), from, to })}</span>
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT + 6}`} preserveAspectRatio="none" aria-hidden className="run-trace-view block w-full overflow-visible border-b border-line-soft">
        <g transform="translate(0 3)" fill="none" strokeLinejoin="round">
          <path
            key={still ? 'still' : series.points.length}
            d={stepPath(series, { width: WIDTH, height: HEIGHT, untilMs })}
            vectorEffect="non-scaling-stroke"
            strokeWidth={2}
            className={still ? 'stroke-azure-500' : 'run-fade stroke-azure-500'}
          />
        </g>
      </svg>
    </figure>
  )
})
