import { memo, useMemo } from 'react'
import { ARTWORK_CONTAINER } from '@/components/cargo-artwork-boxes'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useFormat, useT } from '@/lib/i18n'
import type { IsoSize } from '@/lib/isometric'
import { stopColor, stopForeground } from '@/lib/stops'
import { cn } from '@/lib/utils'
import { useCountUp } from '../useCountUp'
import { cargoCaption, drawnCargo, type DrawnCargo, type RealLayout } from './real-layout'
import { RunRealCargo } from './RunRealCargo'
import { RunTruck } from './RunTruck'
import { sampleLoad } from './run-truck-boxes'
import type { RunView } from './run-truck-shape'

/**
 * Sân khấu của hộp chạy tối ưu: hai số lớn của cách xếp tốt nhất và thùng xe đang đầy dần. Ba mức hình, mức nào cũng chỉ vẽ điều đã biết:
 * chưa có số — thùng rỗng và dải khối chạy vòng; có số kiện — khối mẫu theo đúng tỉ lệ kiện xếp được (và đúng chiều dài đã dùng) kèm câu
 * nói đó là hình minh hoạ; có cách xếp thật — từng kiện thật, màu theo điểm giao. Nhận số rời để chỉ vẽ lại khi số đổi.
 */
export const RunStage = memo(function RunStage({ size, placed, total, volumePercent, usedLengthCm, evaluations, layout = null, strip = false }: {
  /** Lòng thùng của xe đang tính (mét); `null` thì vẽ theo tỉ lệ xe mẫu và bỏ vạch chiều dài. */
  size: IsoSize | null
  placed: number | null
  total: number | null
  volumePercent: number | null
  usedLengthCm: number | null
  /** Số lượt tìm máy chủ báo; đổi thì một vệt sáng quét thùng. */
  evaluations: number | null
  /** Cách xếp thật máy chủ gửi trong lúc chạy; `null` khi chưa gửi — hình là khối mẫu. */
  layout?: RealLayout | null
  /** Lần chạy đã dừng mà không có phương án: còn một dải mảnh với số cuối. */
  strip?: boolean
}) {
  const still = usePrefersReducedMotion() || strip
  const container = size ?? ARTWORK_CONTAINER
  const used = size === null || usedLengthCm === null ? null : Math.min(size.length, usedLengthCm / 100)
  const load = useMemo(
    () => (placed === null || total === null || total <= 0 ? null : sampleLoad(container, placed / total, used)),
    [container, placed, total, used],
  )
  // Không biết lòng thùng, hay gói là của xe khác, thì không vẽ kiện thật — và câu dưới hình theo đúng thứ đang vẽ.
  const cargo = useMemo(() => (size === null || layout === null || strip ? null : drawnCargo(layout, size)), [size, layout, strip])
  const real = useMemo(() => (cargo === null ? undefined : (view: RunView) => <RunRealCargo cargo={cargo} view={view} still={still} />), [cargo, still])
  return (
    <section
      data-run-figure={cargo !== null ? 'real' : load === null ? 'indeterminate' : 'determinate'}
      className={cn('relative flex min-w-0 overflow-hidden rounded-lg bg-canvas-1', strip ? 'h-24 items-center justify-between' : 'flex-col')}
    >
      <Figures placed={placed} total={total} volumePercent={volumePercent} strip={strip} />
      <div className={cn('min-w-0', strip ? 'h-full w-44 flex-none p-2' : 'run-stage-view run-stage-view-server px-2 pb-2')}>
        <RunTruck size={container} load={load} usedLength={used} sweep={evaluations} still={still}>{real}</RunTruck>
      </div>
      {strip || (cargo === null && load === null) ? null : (
        <Caption cargo={cargo} placed={placed} usedLengthCm={usedLengthCm} lengthCm={size === null ? null : size.length * 100} />
      )}
    </section>
  )
})

/** Hai số lớn: số kiện và phần trăm lấp đầy của cách xếp tốt nhất. Chưa có số nào thì không có hàng này. */
function Figures({ placed, total, volumePercent, strip }: { placed: number | null; total: number | null; volumePercent: number | null; strip: boolean }) {
  const t = useT()
  const format = useFormat()
  if ((placed === null || total === null) && volumePercent === null) return null
  return (
    <dl data-run-best className={cn('m-0 flex flex-wrap gap-x-6 gap-y-1 max-sm:gap-x-5', strip ? 'px-4' : 'px-4 pt-3 lg:absolute lg:top-2.5 lg:right-4 lg:z-1 lg:p-0 lg:text-right')}>
      {placed === null || total === null ? null : (
        <Figure
          label={t('serverRun.live.placed')}
          value={placed}
          unit={t('serverRun.live.placedUnit')}
          format={(value) => t('serverRun.live.placedCount', { placed: format.integer(value), total: format.integer(total) })}
        />
      )}
      {volumePercent === null ? null : <Figure label={t('serverRun.live.volume')} value={volumePercent} step={0.1} format={(value) => format.percent(value)} />}
    </dl>
  )
}

/** Trên điện thoại số nhỏ một bậc và đơn vị là chữ phụ, để hai số vừa một hàng; số quá dài thì số thứ hai xuống hàng, không đè nhau. */
function Figure({ label, value, format, unit, step = 1 }: { label: string; value: number; format: (value: number) => string; unit?: string; step?: number }) {
  const ref = useCountUp(value, format, step)
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-small text-glass-dark-muted">{label}</dt>
      <dd className="m-0 font-display text-[26px] leading-[1.15] font-bold whitespace-nowrap text-glass-dark-text tabular-nums font-stretch-112% max-sm:text-[22px]">
        <span ref={ref}>{format(value)}</span>
        {unit === undefined ? null : <span className="max-sm:text-small">{` ${unit}`}</span>}
      </dd>
    </div>
  )
}

/**
 * Chấm điểm giao của chú giải, cùng hình với `StopDot` nhưng vẽ bằng `<circle>` như bánh xe: ô bo góc của HTML bắt phần đồ hoạ dịch thêm
 * một shader đúng lúc kiện thật hiện ra, khung đó dài thêm khoảng 30 ms.
 */
function LegendDot({ stop }: { stop: number }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className="size-5 flex-none font-display text-caption font-semibold tabular-nums">
      <circle cx={10} cy={10} r={10} fill={stopColor(stop)} />
      <text x={10} y={10} textAnchor="middle" dominantBaseline="central" fill={stopForeground(stop)}>{stop}</text>
    </svg>
  )
}

/** Chiều dài đã dùng, câu nói hình đang vẽ gì, và chú giải màu khi đang vẽ kiện thật. */
function Caption({ cargo, placed, usedLengthCm, lengthCm }: { cargo: DrawnCargo | null; placed: number | null; usedLengthCm: number | null; lengthCm: number | null }) {
  const t = useT()
  const format = useFormat()
  return (
    <div className="flex flex-col gap-0.5 px-4 pb-3 text-small text-glass-dark-muted lg:absolute lg:bottom-2.5 lg:left-4 lg:max-w-72 lg:p-0">
      {usedLengthCm === null ? null : (
        <p data-run-used-length className="m-0">
          {t('serverRun.live.usedLength')}{' '}
          <span className="font-mono whitespace-nowrap text-glass-dark-text tabular-nums">
            {lengthCm === null ? format.length(usedLengthCm) : t('serverRun.live.usedLengthValue', { used: format.length(usedLengthCm), total: format.length(lengthCm) })}
          </span>
        </p>
      )}
      <p data-run-caption className="m-0">
        {t(`serverRun.figure.${cargoCaption(cargo, { placed, usedLengthCm })}`)}
        {cargo === null || cargo.boxes.length === cargo.placed
          ? null
          : ` · ${t('serverRun.figure.capped', { drawn: format.integer(cargo.boxes.length), placed: format.integer(cargo.placed) })}`}
      </p>
      {cargo === null ? null : (
        <p data-run-legend className="m-0 flex flex-wrap items-center gap-1.5">
          {t('serverRun.figure.legend')}
          {cargo.stops.map((stop) => <LegendDot key={stop} stop={stop} />)}
        </p>
      )}
    </div>
  )
}
