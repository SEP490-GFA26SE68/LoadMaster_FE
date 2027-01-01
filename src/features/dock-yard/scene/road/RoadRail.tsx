import { Clock, Truck } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useFormat, useT } from '@/lib/i18n'
import { stopColor, stopForeground } from '@/lib/stops'
import type { BayRoad } from '../../dock-types'
import { needleShift, railEnds, STEP_MS, tickLabels, vehicleAt, type RoadDay, type RailEnd } from './road-time'

/** Hai mốc gần nhau hơn mức này thì chỉ mốc đầu in số (px). */
const TICK_GAP = 24
/** Kim đồng hồ cách tâm ô số ít nhất chừng này thì không che số (px). */
const NEEDLE_GAP = 27

const SOURCE_KEYS = { scheduled: 'dockYard.scene.road.railScheduled', about: 'dockYard.scene.road.railAbout' } as const

/**
 * Thước giờ của chuyến. Hai dấu khác nghĩa không dùng chung hình: kim đồng hồ là giờ đang xem, xe chỉ đứng ở chỗ xe thật đang ở (không kéo
 * theo kim, không biết vị trí thì không có). Ô đặc là điểm xe đã tới, ô rỗng là điểm mới có giờ dự kiến.
 */
export function RoadRail({ road, day, shown, rail, label, onMove }: {
  road: BayRoad
  day: RoadDay
  /** Giờ đang xem. */
  shown: number
  /** Bề ngang của thước (px). */
  rail: number
  label: string
  onMove: (at: number | null) => void
}) {
  const t = useT()
  const place = (time: number) => (time - day.from) / (day.to - day.from)
  const percent = (time: number) => `${place(time) * 100}%`
  const nearest = (time: number) => day.from + Math.round((time - day.from) / STEP_MS) * STEP_MS
  const labelled = tickLabels(day.marks.map((mark) => place(mark.at)), rail, TICK_GAP, day.marks.findIndex((mark) => mark.stop !== null && mark.stop.number === road.next?.number))
  const vehicle = vehicleAt(day, road)
  // Xe đứng chờ ở điểm: từ lúc tới điểm đó đến bây giờ là thời gian chờ, không phải quãng đang chạy
  const waitingFrom = road.next?.arrived && vehicle !== null ? Math.min(vehicle, day.now) : null
  const [start, end] = railEnds(day)
  // Đang tua thì kim đi đúng dưới tay người kéo; chỉ lúc đứng ở hiện tại mới nhường chỗ cho ô số, giờ chính xác là vạch mảnh
  const labels = day.marks.flatMap((mark, index) => (mark.stop !== null && labelled[index] ? [place(mark.at)] : []))
  const shift = shown === day.now ? needleShift(place(shown), labels, rail, NEEDLE_GAP) : 0
  return (
    <div className="road-rail">
      <RailTime end={start} day={day} />
      <div className="road-track">
        <i className="road-line" aria-hidden />
        <i className="road-line road-past" aria-hidden style={{ width: percent(waitingFrom ?? day.now) }} />
        {waitingFrom === null ? null : <i className="road-line road-wait" aria-hidden style={{ left: percent(waitingFrom), width: percent(day.from + day.now - waitingFrom) }} />}
        {day.marks.map((mark, index) => (
          <i
            key={mark.stop?.number ?? 'kho'}
            aria-hidden
            className="road-tick"
            data-real={mark.isReal || undefined}
            data-small={!labelled[index] || mark.stop === null || undefined}
            style={{ left: percent(mark.at), ...(mark.stop === null ? null : { '--stop': stopColor(mark.stop.number), '--stop-ink': stopForeground(mark.stop.number) }) } as CSSProperties}
          >
            {mark.stop !== null && labelled[index] ? mark.stop.number : null}
          </i>
        ))}
        {vehicle === null ? null : <i className="road-vehicle" aria-hidden style={{ left: percent(vehicle) }}><Truck strokeWidth={1.75} /></i>}
        <i className="road-here" aria-hidden style={{ left: percent(day.now) }} />
        <input
          type="range"
          min={day.from}
          max={day.to}
          step={STEP_MS}
          value={nearest(shown)}
          aria-label={t('dockYard.scene.road.clock')}
          aria-valuetext={label}
          onChange={(event) => {
            const picked = event.currentTarget.valueAsNumber
            onMove(picked === nearest(day.now) ? null : picked)
          }}
        />
        <i className="road-needle" aria-hidden style={{ left: `calc(${percent(shown)} + ${shift}px)` }}><Clock strokeWidth={2.25} /></i>
      </div>
      <RailTime end={end} day={day} />
    </div>
  )
}

/** Giờ ở một đầu thước. Chuyến chạy qua đêm thì hai đầu thuộc hai ngày nên kèm ngày. */
function RailTime({ end, day }: { end: RailEnd; day: RoadDay }) {
  const t = useT()
  const format = useFormat()
  const time = new Date(end.time)
  const overnight = format.date(new Date(day.from)) !== format.date(new Date(day.to))
  return (
    <span aria-hidden className="road-end">
      {end.source === null ? null : <small>{t(SOURCE_KEYS[end.source])}</small>}
      {overnight ? `${format.time(time)} ${format.dayMonth(time)}` : format.time(time)}
    </span>
  )
}
