import { Check, ChevronLeft, ChevronRight, Pause, Play, SkipBack } from 'lucide-react'
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { useFormat, useT } from '@/lib/i18n'
import { stopColor } from '@/lib/stops'
import { cn } from '@/lib/utils'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { PLAYBACK_SPEEDS, type PlaybackSpeed } from '@/features/viewer3d/viewer-types'
import { dominantStop, timelineBins, timelineSegments, type TimelineSegment } from './operations/operations-model'
import { DARK_FIELD, DARK_SCOPE, GLASS_PRESSED, GlassValue, MUTED } from './panels/scene-ui'

export type TimelineProps<S extends number = PlaybackSpeed> = {
  placements: readonly ScenePlacement[]; step: number; totalSteps: number; playing: boolean; speed: S
  onStepChange: (step: number) => void; onStepForward: () => void; onStepBackward: () => void
  onGoToStart: () => void; onTogglePlaying: () => void; onSpeedChange: (speed: S) => void
  /** Các mức của ô tốc độ kèm tên truy cập và chữ riêng; vắng là 1× · 2× · 4× (mô phỏng tài xế, phương án mẫu) */
  speeds?: readonly S[]; speedLabel?: string; speedText?: (speed: S) => string
  /** Ô thêm ngay trước ô tốc độ (Planner: thời gian thật ước tính của lượt đang xem) */
  extra?: ReactNode
  /** Điểm giao đã đủ kiện trên xe ở bước này: nhãn mang dấu tích thay chấm màu. */
  doneStops?: readonly number[]
  kind?: 'loading' | 'unloading'; orderedOverride?: readonly ScenePlacement[]
  /** Thứ tự dỡ do FE suy ra (phương án cũ không có `unloadingOrder`): nhãn ghi "gợi ý" */
  suggested?: boolean
  /** Điều khiển nền đặc, không blur, nút Phát cyan đặc (màn tài xế, V2.3 đợt 6 — kính chưa đo trên điện thoại thật); mặc định là nút kính. */
  solid?: boolean
}

/** Nút điều khiển vuông kính (`.ib`): 56 px cảm ứng, 40 px từ `xl`. */
const CONTROL = cn('size-14 p-0 xl:size-10 [&_svg]:size-5', GLASS_PRESSED)
/** Nút Phát: lớn hơn các nút bên cạnh (48 px từ `xl`), icon đặc. */
const PLAY = cn(CONTROL, 'xl:size-12 [&_svg]:size-6 [&_svg]:fill-current')
/** Nền của nút Phát: kính cyan rõ hơn nút bên cạnh, không phải gradient của nút chính; màn tài xế là cyan đặc. */
const PLAY_GLASS = 'border-cyan-300/60 bg-cyan-400/30 hover:bg-cyan-400/45 aria-pressed:bg-cyan-400/45 aria-pressed:ring-cyan-300/70'
const PLAY_SOLID = 'border-cyan-300 bg-cyan-300 text-cyan-950 hover:bg-cyan-200 aria-pressed:bg-cyan-200 aria-pressed:text-cyan-950 aria-pressed:ring-0'

/**
 * Nhãn "Điểm n" thẳng dưới các ô của điểm đó: cùng khe 2 px giữa các ô và 3 px giữa hai đoạn như hàng ô, nên nhãn đầu đoạn đứng
 * đúng dưới ô đầu đoạn. Đoạn hẹp chỉ còn số — `em` của container query theo cỡ chữ của chính hàng, một ngưỡng cho cả hai cỡ chữ.
 */
const StopLabels = memo(function StopLabels({ segments, done }: { segments: readonly TimelineSegment[]; done?: readonly number[] }) {
  const t = useT()
  return <div aria-hidden className={cn('pointer-events-none flex gap-0.5 text-body-lg leading-5 font-medium xl:text-caption xl:leading-4', MUTED)}>
    {segments.map(({ stop, from, count }, i) => <span key={from} data-timeline-label className="@container min-w-0"
      style={{ flex: `${count} 0 ${(count - 1) * 2}px`, marginLeft: i ? 3 : 0 }}>
      <span className="flex items-center gap-0.5 whitespace-nowrap @min-[5em]:gap-1">
        {done?.includes(stop) ? <Check data-stop-done strokeWidth={1.5} className="-mx-1 size-4 flex-none text-(--glass-dark-text) transition-transform duration-(--dur-md) motion-safe:starting:scale-0 @min-[5em]:mx-0" />
          : <span className="size-1.5 flex-none rounded-full" style={{ background: stopColor(stop) }} />}
        <span className="@min-[5em]:hidden">{stop}</span>
        <span className="hidden @min-[5em]:inline">{t('common.stop', { number: stop })}</span>
      </span>
    </span>)}
  </div>
})

/**
 * Thanh phát lại bước xếp/dỡ trên nền tối của khung 3D (V2.3 `.tl`). Ô đều nhau, mật độ theo bề rộng thanh chứ không theo số
 * kiện (8–64 ô); ô hiện tại viền trắng có quầng; dưới các ô là nhãn của từng điểm giao. Lệch có chủ ý so với bản mẫu: ô giữ cùng
 * chiều cao (mục 7) thay vì ô hiện tại cao gấp đôi; nút Phát là nút kính cyan, không phải nút chính tròn — màn chỉ có một nút chính
 * (Duyệt). Bọc `memo` (`Timeline`): chọn kiện, mở hộp thông tin không đổi props nào của thanh nên thanh không vẽ lại theo.
 */
function TimelineBar<S extends number = PlaybackSpeed>({ placements, step, totalSteps, playing, speed, onStepChange, onStepForward,
  onStepBackward, onGoToStart, onTogglePlaying, onSpeedChange, kind = 'loading', orderedOverride, suggested = false, solid = false,
  speeds, speedLabel, speedText, extra, doneStops }: TimelineProps<S>) {
  const levels: readonly number[] = speeds ?? PLAYBACK_SPEEDS
  const t = useT()
  const variant = solid ? 'skySolid' : 'glass'
  const format = useFormat()
  const rail = useRef<HTMLDivElement>(null)
  const [budget, setBudget] = useState(32)
  useEffect(() => {
    if (!rail.current) return
    const observer = new ResizeObserver(([entry]) => setBudget(Math.max(8, Math.min(64, Math.floor((entry?.contentRect.width ?? 400) / 18)))))
    observer.observe(rail.current); return () => observer.disconnect()
  }, [])
  const ordered = useMemo(() => orderedOverride ?? [...placements].sort((a, b) => a.step - b.step), [placements, orderedOverride])
  const bins = useMemo(() => timelineBins(ordered, budget), [ordered, budget])
  const segments = useMemo(() => timelineSegments(bins), [bins])
  // Phần không đổi theo bước của từng ô (màu điểm giao chiếm nhiều nhất, ô đầu của một đoạn, chú thích): tính một lần cho mỗi bộ ô,
  // không gọi `t()` cho từng ô mỗi bước phát lại
  const cells = useMemo(() => {
    const starts = new Set(segments.slice(1).map((segment) => segment.from))
    return bins.map((bin, i) => ({
      start: bin.start,
      end: bin.end,
      color: stopColor(dominantStop(bin)),
      boundary: starts.has(i),
      title: bin.stops.map((s) => t('common.stop', { number: s.stop })).join(' / '),
      mixed: bin.stops.length > 1,
    }))
  }, [bins, segments, t])
  const progress = kind === 'unloading' ? step : ordered.filter((p) => p.step <= step).length
  const currentIndex = kind === 'unloading' ? progress : progress - 1
  const minimum = kind === 'loading' && totalSteps ? 1 : 0
  const percent = totalSteps ? Math.round(step / totalSteps * 100) : 0
  const label = kind === 'loading' ? t('viewer.timeline.loadingStep') : t(suggested ? 'viewer.operations.suggestedUnloaded' : 'viewer.operations.unloaded')
  const current = ordered[currentIndex], next = ordered[currentIndex + 1]
  return <div className={cn('flex flex-none flex-wrap items-center gap-x-4 gap-y-1 border-t border-glass-dark-border bg-panel-dark px-3 py-2 text-body-lg sm:flex-nowrap xl:px-4 xl:text-body', DARK_SCOPE)} data-operation-timeline>
    <div className="flex shrink-0 items-center gap-1.5">
      <Button variant={variant} className={CONTROL} aria-label={t('viewer.timeline.start')} onClick={onGoToStart} disabled={!totalSteps}><SkipBack strokeWidth={1.5} /></Button>
      <Button variant={variant} className={CONTROL} aria-label={t('viewer.timeline.back')} onClick={onStepBackward} disabled={step <= minimum}><ChevronLeft strokeWidth={1.5} /></Button>
      <Button variant={variant} className={cn(PLAY, solid ? PLAY_SOLID : PLAY_GLASS)} aria-label={playing ? t('viewer.timeline.pause') : t('viewer.timeline.play')} aria-pressed={playing} onClick={onTogglePlaying} disabled={!totalSteps}>
        {playing ? <Pause strokeWidth={1.5} /> : <Play strokeWidth={1.5} />}
      </Button>
      <Button variant={variant} className={CONTROL} aria-label={t('viewer.timeline.forward')} onClick={onStepForward} disabled={step >= totalSteps}><ChevronRight strokeWidth={1.5} /></Button>
    </div>
    <div className="ml-auto shrink-0 sm:ml-0 sm:w-28">
      <span className={cn('block text-body xl:text-caption', MUTED)}>{label}</span>
      <GlassValue className="text-h3 xl:text-h2" value={format.integer(step)} unit={`/ ${format.integer(totalSteps)}`} />
    </div>
    <div className="order-last min-w-0 basis-full sm:order-none sm:flex-1 sm:basis-auto">
      <div className={cn('mb-1 hidden justify-between gap-4 text-caption lg:flex', MUTED)}>
        <span>{current ? <>{t('viewer.timeline.current', { stop: current.stop })} · <span className="font-mono text-cyan-200">{current.id}</span></> : t('viewer.timeline.done')}</span>
        <span>{next ? t('viewer.timeline.next', { stop: next.stop }) : ''}</span>
      </div>
      <div ref={rail} aria-hidden className="relative flex h-6 items-center gap-0.5" data-timeline-bins={cells.length}>
        {cells.map((cell) => {
          const active = currentIndex >= cell.start && currentIndex < cell.end
          return <span key={cell.start} data-sequence-cell data-current={active} title={cell.title}
            className={cn('relative h-5 min-w-0 flex-1 rounded-[3px]', active && 'ring-2 ring-sky-text shadow-[0_0_14px_rgba(255,255,255,.6)]')}
            style={{ background: cell.color, opacity: active || cell.end <= progress ? 0.95 : 0.38, marginLeft: cell.boundary ? 3 : 0 }}>
            {cell.mixed ? <span className="absolute inset-x-0.5 bottom-0.5 h-0.5 rounded-xs bg-canvas-1/70" /> : null}
          </span>
        })}
      </div>
      <StopLabels segments={segments} done={doneStops} />
      {/* `block`: ô nhập nằm trong dòng chữ chừa thêm 6 px dưới chân. Cỡ cảm ứng: vùng chạm 32 px lấn xuống lề dưới của thanh, không lấn
          lên hàng nhãn; vòng focus sát vùng chạm cũng vì vậy */}
      <input type="range" className="lm-range -mb-2 block min-h-8 focus-visible:-outline-offset-2 xl:mt-0.5 xl:mb-0 xl:h-4 xl:min-h-4 xl:focus-visible:outline-offset-0" min={minimum} max={totalSteps || minimum} step={1} value={step}
        disabled={!totalSteps} onChange={(e) => onStepChange(Number(e.target.value))} aria-label={label}
        aria-valuetext={t('viewer.timeline.valueText', { label, step, total: totalSteps })}
        style={{ '--lm-range-fill': `${percent}%`, '--border': 'var(--border-dark)' } as CSSProperties} />
    </div>
    {extra}
    <label className="hidden shrink-0 sm:flex">
      <span className="sr-only">{t('viewer.timeline.speed')}</span>
      <select aria-label={speedLabel ?? t('viewer.timeline.speedLabel')} value={speed}
        onChange={(e) => { const value = levels.find((level) => level === Number(e.target.value)); if (value !== undefined) onSpeedChange(value as S) }}
        className={cn(DARK_FIELD, 'font-display font-semibold tabular-nums')}>
        {levels.map((level) => <option key={level} value={level}>{speedText ? speedText(level as S) : `${level}×`}</option>)}
      </select>
    </label>
  </div>
}

export const Timeline = memo(TimelineBar) as typeof TimelineBar
