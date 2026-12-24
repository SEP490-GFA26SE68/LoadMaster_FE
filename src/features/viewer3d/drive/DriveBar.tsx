import { ChevronLeft, ChevronRight, LocateFixed, Pause, Play, RotateCcw, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/Button'
import { useFormat, useT } from '@/lib/i18n'
import { stopColor, stopForegroundToken } from '@/lib/stops'
import { cn } from '@/lib/utils'
import { IndicatorTagChip } from '../overlays/IndicatorCard'
import { DARK_SCOPE, GlassSegmented, MUTED } from '../panels/scene-ui'
import { arrivalMarks, packagesLeft, totalPackages } from './drive-progress'
import { warnedIds } from './drive-semantics'
import { phaseSentence } from './drive-text'
import type { DriveLeg, DriveRun, DriveSpeed } from './drive-types'

/** 56 px trên màn cảm ứng, 40 px từ `xl`, như các nút của thanh phát. */
const CONTROL = 'size-14 shrink-0 p-0 xl:size-10 [&_svg]:size-5'
const MAIN = cn(CONTROL, 'border-cyan-300/60 bg-cyan-400/30 hover:bg-cyan-400/45 xl:size-12 [&_svg]:size-6')
const SPEEDS = ([1, 2, 4] satisfies DriveSpeed[]).map((value) => ({ value, label: `×${value}` }))

/** Tiến trình cả chuyến với mốc từng điểm giao. Vạch chạy ghi thẳng vào phần tử theo đồng hồ của lượt chạy, không qua state. */
function DriveTrack({ run: { controls, stops } }: { run: DriveRun }) {
  const fill = useRef<HTMLSpanElement>(null)
  const marks = useMemo(() => arrivalMarks(controls.timeline), [controls])
  useEffect(() => {
    let frame = 0
    const draw = () => {
      cancelAnimationFrame(frame)
      if (fill.current) fill.current.style.transform = `scaleX(${controls.time() / controls.timeline.durationMs})`
      if (controls.getSnapshot().status === 'running') frame = requestAnimationFrame(draw)
    }
    draw()
    const unsubscribe = controls.subscribe(draw)
    return () => { cancelAnimationFrame(frame); unsubscribe() }
  }, [controls])
  return <div aria-hidden className="relative mx-3 h-7">
    <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-border-dark">
      <span ref={fill} className="block h-full origin-left scale-x-0 bg-cyan-400" />
    </span>
    {stops.map((stop, index) => <span key={stop.stopNumber} title={stop.stopName}
      className="absolute top-1/2 grid size-6 -translate-1/2 place-items-center rounded-full font-mono text-caption font-semibold ring-2 ring-panel-dark"
      style={{ left: `${(marks[index] ?? 1) * 100}%`, background: stopColor(stop.stopNumber), color: `var(${stopForegroundToken(stop.stopNumber)})` }}>
      {stop.stopNumber}
    </span>)}
  </div>
}

/**
 * Thanh chạy giả định, thay thanh phát của Planner trong lúc chế độ mở: thoát, điểm trước, dừng / chạy tiếp, điểm kế, câu nói xe đang làm gì, tiến
 * trình cả chuyến và tốc độ hình. Hai dòng chữ luôn một dòng mỗi thứ: thanh không đổi chiều cao giữa các pha, nên khung 3D không phải đổi cỡ
 * khi xe đang chạy. Giảm chuyển động (`controls.still`): nút giữa là "Điểm kế", đi qua từng cảnh đứng yên.
 */
export function DriveBar({ run, legs, following, onFollow, onExit, estimated }: {
  run: DriveRun; legs: readonly (DriveLeg | null)[]; following: boolean; onFollow: () => void; onExit: () => void
  /** Số do màn tự ước tính (phương án máy chủ, bản chỉnh chưa duyệt); không thì là số của lần chạy mẫu. */
  estimated: boolean
}) {
  const t = useT()
  const format = useFormat()
  const { controls, stops } = run
  const snapshot = useSyncExternalStore(controls.subscribe, controls.getSnapshot)
  const { status, phase, stopIndex } = snapshot
  const [speed, setSpeed] = useState(controls.speed)
  const main = useRef<HTMLButtonElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  useEffect(() => main.current?.focus(), [])
  // Hết chuyến là "Điểm kế" khoá: nút đang giữ con trỏ mà khoá thì trình duyệt bỏ rơi con trỏ về <body>.
  useEffect(() => {
    if (status === 'finished' && [next.current, document.body].includes(document.activeElement as HTMLElement)) main.current?.focus()
  }, [status])

  const paused = status === 'paused'
  const { label, Icon } = status === 'finished' ? { label: t('plannerDrive.again'), Icon: RotateCcw }
    : controls.still ? { label: t('plannerDrive.next'), Icon: ChevronRight }
      : paused ? { label: t('plannerDrive.play'), Icon: Play } : { label: t('plannerDrive.pause'), Icon: Pause }
  const situation = phase === 'corner' ? 'CORNERING' as const : phase === 'brake' ? 'BRAKING' as const : null
  const leg = legs[stopIndex] ?? null
  const atRisk = situation && leg?.restraint ? { count: warnedIds(leg, situation).size, total: leg.onBoard } : null
  const sentence = status === 'preparing' ? t('plannerDrive.preparing') : phaseSentence(t, snapshot, stops)

  return <section aria-label={t('plannerDrive.region')} data-drive-bar data-drive-status={status} data-drive-phase={phase} data-drive-stop={stopIndex}
    className={cn('flex flex-none flex-wrap items-center gap-x-4 gap-y-2 border-t border-glass-dark-border bg-panel-dark px-3 py-2 text-body-lg xl:flex-nowrap xl:px-4 xl:text-body', DARK_SCOPE)}>
    <div className="flex shrink-0 items-center gap-1.5">
      <Button variant="glass" className={CONTROL} aria-label={t('plannerDrive.exit')} title={t('plannerDrive.exit')} aria-keyshortcuts="Escape" onClick={onExit}><X strokeWidth={1.5} /></Button>
      <Button variant="glass" className={CONTROL} aria-label={t('plannerDrive.previous')} title={t('plannerDrive.previous')} aria-keyshortcuts="ArrowLeft" onClick={controls.previous}><ChevronLeft strokeWidth={1.5} /></Button>
      <Button ref={main} variant="glass" className={MAIN} aria-label={label} title={label} aria-keyshortcuts="Space" onClick={controls.toggle}><Icon strokeWidth={1.5} /></Button>
      {controls.still ? null : <Button ref={next} variant="glass" className={CONTROL} aria-label={t('plannerDrive.next')} title={t('plannerDrive.next')} aria-keyshortcuts="ArrowRight"
        disabled={status === 'finished'} onClick={controls.next}><ChevronRight strokeWidth={1.5} /></Button>}
    </div>
    <div className="min-w-0 flex-1 basis-60 max-sm:order-1 max-sm:basis-76 xl:w-104 xl:flex-none">
      {/* Điện thoại: hai dòng chữ có một hàng riêng ("Theo xe" lên cùng hàng với các nút) và nhãn đứng cạnh câu, để dòng số không bị cắt. */}
      <p className="flex items-center gap-2">
        <span className="truncate font-display font-semibold" title={sentence}>{sentence}</span>
        {atRisk ? <IndicatorTagChip tag={estimated ? 'estimate' : 'mock'} /> : null}
      </p>
      <p className={cn('flex h-6 items-center gap-2 text-body-lg xl:h-5 xl:text-small', MUTED)}>
        {atRisk ? <>
          <span aria-hidden className="size-3 shrink-0 rounded-[3px] border-2" style={{ borderColor: 'var(--restraint-mark)' }} />
          <span className="truncate">{t('plannerDrive.atRisk', { count: format.integer(atRisk.count), total: format.integer(atRisk.total) })}</span>
        </> : <span className="truncate">{t('plannerDrive.onBoard', { count: format.integer(packagesLeft(stops, snapshot)), total: format.integer(totalPackages(stops)) })}</span>}
      </p>
    </div>
    <div className="order-last min-w-0 basis-full xl:order-none xl:flex-1 xl:basis-auto"><DriveTrack run={run} /></div>
    {/* Luôn chiếm chỗ: hiện ra không đẩy thanh cao thêm. Bấm xong nút ẩn đi nên con trỏ sang nút chính. */}
    <Button variant="glass" className={cn('h-14 shrink-0 px-3 xl:h-10', following && 'invisible')} onClick={() => { onFollow(); main.current?.focus() }}>
      <LocateFixed strokeWidth={1.5} /><span className="max-sm:sr-only">{t('plannerDrive.follow')}</span>
    </Button>
    {controls.still ? null : <GlassSegmented ariaLabel={t('plannerDrive.speed')} options={SPEEDS} value={speed} className="shrink-0 max-sm:order-1"
      onChange={(value) => { controls.setSpeed(value); setSpeed(value) }} />}
  </section>
}
