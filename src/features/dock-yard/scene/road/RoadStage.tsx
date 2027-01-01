import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { BayRoad } from '../../dock-types'
import { roadVars } from '../scene-images'
import type { ElementSize } from '../useElementSize'
import type { SceneMotion } from '../useSceneMotion'
import { dayLight, vietnamMinute, type Light } from '../yard/yard-view'
import { roadLayout, sunAt } from './road-layers'
import { LEG_M, liveMoment, metresAt, roadDay } from './road-time'
import { RoadClock } from './RoadClock'
import { RoadScenery } from './RoadScenery'
import { RoadSign } from './RoadSign'
import { useLightStack } from './useLightStack'
import { useRoadDrive, type DriveMode } from './useRoadDrive'
import './road.css'

/** Giờ "lúc này" của cảnh nhích theo nhịp này: đủ để phút trên thước không đứng lại. */
const NOW_TICK_MS = 20_000
/** Lề hai bên thước và hai nhãn giờ ở hai đầu (px), để biết số trên mốc còn chỗ không. */
const RAIL_MARGINS = 230

/**
 * Chuyến đang chạy: xe chạy trên đường, trời theo giờ đang xem. Xe chạy đều chỉ nói là đang trên đường, không phải vị trí; chỗ nào có biển
 * điểm giao thì giờ trên biển là giờ nguồn trả. Nơi gọi đặt `key` theo mã chuyến.
 */
export function RoadStage({ road, departureAt, view, panel, first, motion, isLeaving }: {
  road: BayRoad
  departureAt: string | null
  view: ElementSize
  panel: number
  /** Ánh sáng đã tải sẵn. */
  first: Light
  motion: SceneMotion
  isLeaving: boolean
}) {
  const stage = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(Date.now)
  const [at, setAt] = useState<number | null>(null)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), NOW_TICK_MS)
    return () => clearInterval(timer)
  }, [])

  const day = useMemo(() => roadDay(departureAt, road, now), [departureAt, road, now])
  const marks = day?.marks ?? []
  const live = liveMoment(road)
  const mode: DriveMode = at !== null ? 'scrub' : live.kind === 'heading' ? 'cruise' : 'parked'
  // Xe đang đứng ở điểm giao thì đứng đúng cạnh biển của điểm đó, kể cả khi đã đứng được một lúc
  const standing = live.kind === 'atStop' ? marks.find((mark) => mark.stop?.number === live.stop.number) : undefined
  const position = metresAt(marks, at ?? standing?.at ?? now)

  const shown = new Date(at ?? now)
  const { lights, shown: light } = useLightStack(dayLight(shown), first)
  const sun = sunAt(vietnamMinute(shown))
  const { width, height } = view
  const layout = useMemo(() => roadLayout({ width, height, panel }), [width, height, panel])
  useRoadDrive(stage, { mode, position, running: motion.running, reduced: motion.reduced, layout, scenery: lights.length })

  const lengths = { '--m': layout.metre, '--panel': panel, '--bar': layout.bar, '--ground': layout.ground, '--truck': layout.truck, '--sign': layout.sign, '--sign-h': layout.signHeight }
  const style = {
    ...Object.fromEntries(Object.entries(lengths).map(([name, value]) => [name, `${value}px`])),
    '--sun-x': sun?.x ?? 0,
    '--sun-y': sun?.y ?? 0,
  } as CSSProperties
  return (
    <div
      ref={stage}
      className="road"
      data-mode={mode}
      data-light={light}
      data-compact={layout.compact || undefined}
      data-leaving={isLeaving || undefined}
      inert={isLeaving}
      style={style}
    >
      <div aria-hidden className="road-view">
        {lights.map((name) => <RoadScenery key={name} light={name} isShown={name === light} layout={layout} />)}
        {live.kind === 'heading' ? <RoadSign stop={live.stop} time={live.time} place={null} /> : null}
        {marks.map((mark, index) => <RoadSign key={mark.stop?.number ?? 'kho'} stop={mark.stop} time={mark.time} place={index * LEG_M} />)}
        <div data-road-truck="" className="road-truck">
          {lights.map((name) => <i key={name} className="road-skin" data-shown={name === light || undefined} style={roadVars(name)} />)}
          <i className="road-wheel road-wheel-rear"><i data-road-wheel="" /></i>
          <i className="road-wheel road-wheel-front"><i data-road-wheel="" /></i>
          <i className="road-beam" />
        </div>
      </div>
      <RoadClock
        road={road}
        day={day}
        at={at}
        now={now}
        rail={width - panel - RAIL_MARGINS}
        compact={layout.compact}
        isCruising={mode === 'cruise'}
        motion={motion}
        onMove={setAt}
      />
    </div>
  )
}
