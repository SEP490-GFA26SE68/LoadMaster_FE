import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useFormat, useT } from '@/lib/i18n'
import type { BayRoad } from '../../dock-types'
import { MockTag } from '../../MockTag'
import { MotionToggle } from '../MotionToggle'
import type { SceneMotion } from '../useSceneMotion'
import { isForecast, lateLevel, momentText } from './road-text'
import { liveMoment, momentAt, type RoadDay } from './road-time'
import { RoadRail } from './RoadRail'

/**
 * Giờ trên đường: giờ đang xem, một câu nói chuyến ở giờ đó, và thước kéo qua các mốc. Kéo về trước là giờ xe đã tới thật, kéo về sau là giờ
 * dự kiến. Nguồn không cho giờ nào thì không có thước.
 */
export function RoadClock({ road, day, at, now, rail, compact, isCruising, motion, onMove }: {
  road: BayRoad
  day: RoadDay | null
  /** Giờ đang xem; `null` là lúc này. */
  at: number | null
  now: number
  /** Bề ngang của thước (px). */
  rail: number
  compact: boolean
  isCruising: boolean
  motion: SceneMotion
  onMove: (at: number | null) => void
}) {
  const t = useT()
  const format = useFormat()
  const shown = at ?? now
  const moment = at === null || !day ? liveMoment(road) : momentAt(day, at)
  const late = moment && 'stop' in moment ? lateLevel(moment.stop) : null
  const spoken = moment ? momentText(moment, t, format, false) : ''
  const clock = format.time(new Date(shown))
  return (
    <div className="road-bar">
      <div className="road-now">
        <p className="road-time">
          <b>{clock}</b>
          {at === null ? <span>{t('dockYard.scene.road.now')}</span> : null}
        </p>
        <p className="road-moment">
          <span>{moment ? momentText(moment, t, format, compact) : ''}</span>
          {road.isMockResult && moment && isForecast(moment) ? <MockTag /> : null}
          {late ? <em>{t(`common.deadlineStatuses.${late}`)}</em> : null}
          {at === null && !road.position?.located ? <span className="road-quiet">{t('dockYard.scene.road.noPosition')}</span> : null}
        </p>
        {at === null ? null : (
          <Button variant="skySolid" size="sm" onClick={() => onMove(null)} className="road-live focus-visible:outline-cyan-300">
            <RotateCcw aria-hidden strokeWidth={1.75} />
            {t('dockYard.scene.road.now')}
          </Button>
        )}
        {isCruising ? <MotionToggle motion={motion} className="road-toggle" /> : null}
      </div>
      {day ? <RoadRail road={road} day={day} shown={shown} rail={rail} label={`${clock}, ${spoken}`} onMove={onMove} /> : null}
    </div>
  )
}
