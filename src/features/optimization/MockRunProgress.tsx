import { Check } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { ARTWORK_CONTAINER } from '@/components/cargo-artwork-boxes'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useFormat, useT } from '@/lib/i18n'
import type { IsoSize } from '@/lib/isometric'
import { cn } from '@/lib/utils'
import type { RunProgressView, RunStage } from './run-progress'
import { RunStageList } from './RunStageList'
import { RUN_BODY_HEIGHT } from './run-stage/run-layout'
import { RunTruck } from './run-stage/RunTruck'
import { sampleLoad } from './run-stage/run-truck-boxes'
import './run-stage/run-stage.css'

export type RunDetail = { readonly label: string; readonly value: ReactNode }

/**
 * Thân hộp chạy của kho mẫu: cùng sân khấu và cùng hai cột với hộp của máy chủ (`BackendRunProgress`). Service mô phỏng chỉ báo số kiện
 * **đã xét**, nên thùng xe đầy theo phần việc đó và câu dưới hình nói vậy — không có số kiện xếp được hay tỷ lệ lấp đầy cho tới khi lưu.
 */
export function MockRunProgress({ stage, view, size, details }: {
  stage: RunStage
  view: RunProgressView
  /** Lòng thùng của xe trong chuyến (mét); `null` thì vẽ theo tỉ lệ xe mẫu. */
  size: IsoSize | null
  details: readonly RunDetail[]
}) {
  const t = useT()
  const format = useFormat()
  const { total, plans, checked, workload, fraction } = view
  return (
    <div className={cn('flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:gap-x-6', RUN_BODY_HEIGHT)}>
      <div className="flex min-w-0 flex-col gap-3">
        <CheckedStage size={size ?? ARTWORK_CONTAINER} fraction={fraction} />
        <div
          role="progressbar" aria-label={t('optimization.running.title')} aria-valuemin={0} aria-valuemax={workload} aria-valuenow={checked}
          className="h-1.5 overflow-hidden rounded-full bg-n-100"
        >
          <div
            className="h-full origin-left rounded-full bg-azure-500 transition-transform duration-(--dur-md) ease-decelerate motion-reduce:transition-none"
            style={{ transform: `scaleX(${(fraction ?? 0).toFixed(3)})` }}
          />
        </div>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {plans.map(({ objective, placed }) => (
            <li key={objective} data-plan-progress={objective} className="flex items-center gap-2.5 text-small text-ink-2">
              <span className="min-w-0 flex-1 text-ink-strong">{t(`runs.objectives.${objective}`)}</span>
              <span className="flex-none text-ink-3 tabular-nums">
                {placed === undefined ? t('optimization.running.planWaiting') : t('optimization.running.planProgress', { placed: format.integer(placed), total: format.integer(total) })}
              </span>
              <Check aria-hidden className={placed !== undefined && placed >= total ? 'size-4 flex-none text-azure-700' : 'invisible size-4 flex-none'} strokeWidth={2} />
            </li>
          ))}
        </ul>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <RunStageList stage={stage} />
        <dl className="m-0 flex flex-col gap-2 border-t border-line-soft pt-3 text-small">
          {details.map((detail) => (
            <div key={detail.label} className="flex flex-col">
              <dt className="text-ink-3">{detail.label}</dt>
              <dd className="m-0 text-ink-1">{detail.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}

/** Sân khấu theo phần việc đã xong; `null` là chưa có số nào — thùng rỗng và dải khối chạy vòng. */
function CheckedStage({ size, fraction }: { size: IsoSize; fraction: number | null }) {
  const t = useT()
  const still = usePrefersReducedMotion()
  const load = useMemo(() => (fraction === null ? null : sampleLoad(size, fraction, null)), [size, fraction])
  return (
    <section data-run-figure={load === null ? 'indeterminate' : 'determinate'} className="relative flex min-w-0 flex-col overflow-hidden rounded-lg bg-canvas-1">
      <div className="run-stage-view min-w-0 px-2 pb-2">
        <RunTruck size={size} load={load} usedLength={null} sweep={null} still={still} />
      </div>
      {load === null ? null : (
        <p data-run-caption className="m-0 px-4 pb-3 text-small text-glass-dark-muted lg:absolute lg:bottom-2.5 lg:left-4 lg:max-w-72 lg:p-0">
          {t('optimization.running.figure')}
        </p>
      )}
    </section>
  )
}
