import { memo, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { VehicleName } from '@/components/VehicleName'
import { useFormat, useT } from '@/lib/i18n'
import type { IsoSize } from '@/lib/isometric'
import { cn } from '@/lib/utils'
import type { JobProgress, OptimizationJob } from './load-plans-backend-api'
import type { RealLayout } from './run-stage/real-layout'
import { StepList, type StepItem } from './RunStageList'
import { RUN_BODY_HEIGHT } from './run-stage/run-layout'
import { RunStage } from './run-stage/RunStage'
import { RunTrace } from './run-stage/RunTrace'
import { bestSample } from './run-stage/run-best'
import { OptimizationMethod } from './OptimizationMethod'
import { planAlgorithmLabel, planAlgorithmNote } from './server-algorithms'
import { liveProgress, sameSteps } from './server-run-items'
import type { RunWatch } from './useRunTrace'

/** Đầu vào thật của lần chạy, đọc sẵn ở Thiết lập tối ưu (Chi tiết chuyến của máy chủ). Số nào không có thì `null` — không vẽ dòng đó. */
export type RunInputs = {
  readonly packageCount: number | null
  readonly stopCount: number | null
  readonly vehicleName: string | null
  /** Lòng thùng của xe (mét) để hình đúng tỉ lệ; vắng khi chưa đọc được thì vẽ theo xe mẫu và không có vạch chiều dài. */
  readonly vehicleSize?: IsoSize | null
  /** Credit của lần chạy; vắng khi gói không giới hạn hoặc chưa đọc được. */
  readonly creditCost?: number | null
}

/**
 * Phần "đang chạy" của hộp thoại chạy tối ưu máy chủ. Trái: sân khấu thùng xe (`RunStage`) và đường kết quả; phải: các bước, vòng tìm, số
 * sống và đầu vào của lần chạy. Mọi số là số máy chủ trả hoặc của chuyến; máy chủ chưa trả trường nào thì phần đó không có. Các phần nặng
 * nhận số rời và bọc `memo`: một lần đọc không đổi số thì không vẽ lại hình. Số sống không nằm trong vùng live — vùng `role="status"` của
 * hộp thoại chỉ đổi theo bước. Màn hẹp: sân khấu → bước đang chạy → đường kết quả → số và đầu vào.
 */
export function BackendRunProgress({ job, steps, watch, size, layout, inputs }: {
  job: OptimizationJob | null
  steps: readonly StepItem[]
  watch: RunWatch
  size: IsoSize | null
  layout: RealLayout | null
  inputs?: RunInputs | undefined
}) {
  const progress = liveProgress(job)
  const best = bestSample(progress)
  const total = progress?.totalPackages ?? null
  const evaluations = progress?.search?.evaluations ?? null
  return (
    <div className={cn('flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:grid-rows-[auto_1fr] lg:gap-x-6', RUN_BODY_HEIGHT)}>
      <RunStage size={size} placed={best.placed} total={total} volumePercent={best.volumePercent} usedLengthCm={best.usedLengthCm} evaluations={evaluations} layout={layout} />
      <div className="flex flex-col gap-4 max-lg:contents lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <RunSteps items={steps} />
        {progress ? <LiveFigures progress={progress} /> : null}
        {inputs ? <RunInputsList inputs={inputs} /> : null}
      </div>
      <div className="flex min-w-0 flex-col gap-2.5 max-lg:order-2">
        <RunTrace samples={watch.samples} total={total} untilMs={job?.elapsedMs ?? 0} evaluations={evaluations} />
        <RunMethod algorithm={progress?.algorithm ?? null} tier={job?.runAlgorithm ?? null} />
      </div>
    </div>
  )
}

/** Các bước, chỉ vẽ lại khi bước đổi. Màn hẹp chỉ hiện bước đang chạy; nút "Bước 3 / 5" mở đủ danh sách. */
const RunSteps = memo(function RunSteps({ items }: { items: readonly StepItem[] }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  if (items.length === 0) return null
  const index = items.findIndex((item) => item.state === 'current')
  return (
    <div className="flex items-start justify-between gap-3 max-lg:order-1">
      <StepList
        items={items}
        label={t('serverRun.steps.label')}
        attribute="data-server-step"
        className={cn('min-w-0 flex-1', !open && 'max-md:[&>li:not([aria-current])]:hidden')}
      />
      {index < 0 ? null : (
        <Button type="button" variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="flex-none md:hidden">
          {t('serverRun.steps.position', { index: index + 1, count: items.length })}
        </Button>
      )}
    </div>
  )
}, (previous, next) => sameSteps(previous.items, next.items))

/**
 * Thuật toán đang chạy kèm một câu nó làm gì (mã lạ thì không có câu), và lối mở "Cách hệ thống tính" — có cả khi máy chủ chưa báo thuật
 * toán. Đứng dưới đường kết quả: tên dài nên cần cả bề ngang của cột trái. Bọc `memo` nên không vẽ lại mỗi lần đọc job.
 */
const RunMethod = memo(function RunMethod({ algorithm, tier }: { algorithm: JobProgress['algorithm']; tier: string | null }) {
  const t = useT()
  const note = algorithm ? planAlgorithmNote(algorithm, t) : null
  return (
    <OptimizationMethod
      tier={tier}
      lead={algorithm ? (
        <dl className="m-0 flex min-w-0 flex-wrap gap-x-2 text-small">
          <dt className="text-ink-3">{t('serverRun.algorithm')}</dt>
          <dd className="m-0 text-ink-1">{planAlgorithmLabel(algorithm, t)}</dd>
        </dl>
      ) : null}
      hint={note ? <p data-run-algorithm-note className="m-0 mt-0.5 text-small text-ink-3">{note}</p> : null}
    />
  )
})

/** Vòng tìm (giây đã dùng so giây được phép) và số sống; số nào máy chủ chưa có thì không có dòng đó. */
function LiveFigures({ progress }: { progress: JobProgress }) {
  const t = useT()
  const format = useFormat()
  const { search, layoutsTried } = progress
  const searching = progress.stage === 'IMPROVING' && search !== undefined ? search : null
  return (
    <div data-run-live className="flex flex-col gap-2 border-t border-line-soft pt-3 max-lg:order-3">
      {searching === null ? null : (
        <div className="flex flex-col gap-1.5">
          <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-n-100">
            <span
              data-run-search-bar
              className="block h-full origin-left rounded-full bg-azure-500 transition-transform duration-(--dur-slow) ease-linear motion-reduce:transition-none"
              style={{ transform: `scaleX(${Math.min(1, searching.elapsedSec / searching.budgetSec).toFixed(3)})` }}
            />
          </span>
          <span className="text-small text-ink-2 tabular-nums">
            {t('serverRun.live.searchClock', { elapsed: format.integer(Math.floor(searching.elapsedSec)), budget: format.integer(searching.budgetSec) })}
          </span>
        </div>
      )}
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-small">
        {layoutsTried === null ? null : <Row label={t('serverRun.live.layouts')}>{format.integer(layoutsTried)}</Row>}
        {search === undefined ? null : <Row label={t('serverRun.live.evaluations')}>{format.integer(search.evaluations)}</Row>}
      </dl>
    </div>
  )
}

function Row({ label, text = false, children }: { label: string; text?: boolean; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-3">{label}</dt>
      <dd className={cn('m-0 text-right text-ink-1', !text && 'font-mono tabular-nums')}>{children}</dd>
    </>
  )
}

const RunInputsList = memo(function RunInputsList({ inputs }: { inputs: RunInputs }) {
  const t = useT()
  const format = useFormat()
  const count = (value: number | null | undefined) => (value == null ? null : format.integer(value))
  const rows = [
    { key: 'packages', label: t('serverRun.inputs.packages'), value: count(inputs.packageCount), text: false },
    { key: 'stops', label: t('serverRun.inputs.stops'), value: count(inputs.stopCount), text: false },
    { key: 'vehicle', label: t('serverRun.inputs.vehicle'), value: inputs.vehicleName && <VehicleName name={inputs.vehicleName} />, text: true },
    { key: 'credit', label: t('serverRun.inputs.credit'), value: count(inputs.creditCost), text: false },
  ].filter((row) => row.value !== null)
  if (rows.length === 0) return null
  return (
    <section data-run-inputs className="flex flex-col gap-1.5 border-t border-line-soft pt-3 max-lg:order-4">
      <h3 className="m-0 text-small font-medium text-ink-2">{t('serverRun.inputs.title')}</h3>
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-small">
        {rows.map((row) => <Row key={row.key} label={row.label} text={row.text}>{row.value}</Row>)}
      </dl>
    </section>
  )
})
