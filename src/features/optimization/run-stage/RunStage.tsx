import { memo, useMemo } from 'react'
import { ARTWORK_CONTAINER } from '@/components/cargo-artwork-boxes'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useFormat, useT } from '@/lib/i18n'
import type { IsoSize } from '@/lib/isometric'
import { cn } from '@/lib/utils'
import { useCountUp } from '../useCountUp'
import { RunTruck } from './RunTruck'
import { sampleLoad } from './run-truck-boxes'

/**
 * Sân khấu của hộp chạy tối ưu: hai số lớn của cách xếp tốt nhất và thùng xe đang đầy dần. Ba mức hình, mức nào cũng chỉ vẽ điều đã biết:
 * chưa có số — thùng rỗng và dải khối chạy vòng; có số kiện — khối mẫu theo đúng tỉ lệ kiện xếp được (và đúng chiều dài đã dùng) kèm câu
 * nói đó là hình minh hoạ; có cách xếp thật — từng kiện thật. Nhận số rời để chỉ vẽ lại khi số đổi.
 */
export const RunStage = memo(function RunStage({ size, placed, total, volumePercent, usedLengthCm, evaluations, strip = false }: {
  /** Lòng thùng của xe đang tính (mét); `null` thì vẽ theo tỉ lệ xe mẫu và bỏ vạch chiều dài. */
  size: IsoSize | null
  placed: number | null
  total: number | null
  volumePercent: number | null
  usedLengthCm: number | null
  /** Số lượt tìm máy chủ báo; đổi thì một vệt sáng quét thùng. */
  evaluations: number | null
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
  return (
    <section
      data-run-figure={load === null ? 'indeterminate' : 'determinate'}
      className={cn('relative flex min-w-0 overflow-hidden rounded-lg bg-canvas-1', strip ? 'h-24 items-center justify-between' : 'flex-col')}
    >
      <Figures placed={placed} total={total} volumePercent={volumePercent} strip={strip} />
      <div className={cn('min-w-0', strip ? 'h-full w-44 flex-none p-2' : 'run-stage-view px-2 pb-2')}>
        <RunTruck size={container} load={load} usedLength={used} sweep={evaluations} still={still} />
      </div>
      {strip ? null : <Caption sample={load !== null} usedLengthCm={usedLengthCm} lengthCm={size === null ? null : size.length * 100} />}
    </section>
  )
})

/** Hai số lớn: số kiện và phần trăm lấp đầy của cách xếp tốt nhất. Chưa có số nào thì không có hàng này. */
function Figures({ placed, total, volumePercent, strip }: { placed: number | null; total: number | null; volumePercent: number | null; strip: boolean }) {
  const t = useT()
  const format = useFormat()
  if ((placed === null || total === null) && volumePercent === null) return null
  return (
    <dl data-run-best className={cn('m-0 flex gap-x-6 gap-y-1', strip ? 'px-4' : 'px-4 pt-3 lg:absolute lg:top-2.5 lg:right-4 lg:z-1 lg:p-0 lg:text-right')}>
      {placed === null || total === null ? null : (
        <Figure
          label={t('serverRun.live.placed')}
          value={placed}
          format={(value) => t('serverRun.live.placedValue', { placed: format.integer(value), total: format.integer(total) })}
        />
      )}
      {volumePercent === null ? null : <Figure label={t('serverRun.live.volume')} value={volumePercent} step={0.1} format={(value) => format.percent(value)} />}
    </dl>
  )
}

function Figure({ label, value, format, step = 1 }: { label: string; value: number; format: (value: number) => string; step?: number }) {
  const ref = useCountUp(value, format, step)
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-small text-glass-dark-muted">{label}</dt>
      <dd className="m-0 font-display text-[26px] leading-[1.15] font-bold whitespace-nowrap text-glass-dark-text tabular-nums font-stretch-112%"><span ref={ref}>{format(value)}</span></dd>
    </div>
  )
}

/** Chiều dài đã dùng và câu nói hình đang vẽ gì. */
function Caption({ sample, usedLengthCm, lengthCm }: { sample: boolean; usedLengthCm: number | null; lengthCm: number | null }) {
  const t = useT()
  const format = useFormat()
  if (!sample) return null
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
      <p data-run-caption className="m-0">{t('serverRun.figure.sample')}</p>
    </div>
  )
}
