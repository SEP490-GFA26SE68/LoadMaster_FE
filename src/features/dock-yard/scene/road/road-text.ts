import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'
import { stopName } from '../../dock-text'
import type { RoadStop } from '../../dock-types'
import type { RoadMoment } from './road-time'

/** Điểm giao có nguy cơ hay đã chắc trễ hạn mà xe chưa tới: màn nói mức hạn bằng chữ. */
export const lateLevel = (stop: RoadStop | null) => (stop !== null && !stop.arrived && (stop.level === 'AT_RISK' || stop.level === 'MISSED') ? stop.level : null)

/** Một câu cho giờ đang xem. `brief` bỏ tên điểm, chỉ còn số: màn hẹp không đủ chỗ, tên đọc ở biển và ở danh sách điểm. */
export function momentText(moment: RoadMoment, t: TFunction, format: Formatter, brief: boolean): string {
  const clock = (time: number) => format.time(new Date(time))
  const named = (stop: RoadStop) => (brief ? t('common.stop', { number: stop.number }) : stopName(stop, t))
  switch (moment.kind) {
    case 'departure':
      return t('dockYard.scene.road.departed', { time: clock(moment.time) })
    case 'heading':
      return moment.time === null
        ? t('dockYard.scene.road.heading', { stop: named(moment.stop) })
        : t(brief ? 'dockYard.scene.road.headingBrief' : 'dockYard.scene.road.headingAt', { stop: named(moment.stop), time: clock(moment.time) })
    case 'atStop':
      return moment.since === null
        ? t('dockYard.scene.road.atStop', { stop: named(moment.stop) })
        : t('dockYard.scene.road.atStopSince', { stop: named(moment.stop), time: clock(moment.since) })
    case 'allDone':
      return t('dockYard.scene.road.allDone')
    case 'expected':
      return t(brief ? 'dockYard.scene.road.headingBrief' : 'dockYard.scene.road.expected', { stop: named(moment.stop), time: clock(moment.time) })
    case 'arrived':
      return t('dockYard.scene.road.arrived', { stop: named(moment.stop), time: clock(moment.time) })
  }
}

/** Giờ trong câu là do mô phỏng tính (chưa xảy ra) thì cần nhãn nguồn. */
export const isForecast = (moment: RoadMoment) => moment.kind === 'expected' || (moment.kind === 'heading' && moment.time !== null)
