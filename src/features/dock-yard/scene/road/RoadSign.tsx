import { Warehouse } from 'lucide-react'
import { useFormat, useT } from '@/lib/i18n'
import { stopColor, stopForeground } from '@/lib/stops'
import type { RoadStop } from '../../dock-types'
import { lateLevel } from './road-text'

/**
 * Biển bên đường: điểm giao kèm giờ tới thật hoặc giờ dự kiến, hay kho xuất phát (`stop` là `null`). Biển cam là điểm sát hạn, trễ hạn và
 * luôn kèm chữ. Chỉ là hình: thanh giờ và danh sách điểm giao nói cùng nội dung bằng chữ.
 */
export function RoadSign({ stop, time, place }: {
  stop: RoadStop | null
  time: number | null
  /** Chỗ của biển trên đường (m); `null` là biển chỉ hướng lặp lại khi xe chạy đều. */
  place: number | null
}) {
  const t = useT()
  const format = useFormat()
  const late = lateLevel(stop)
  const clock = time === null ? null : format.time(new Date(time))
  const source = stop === null ? 'scheduled' : stop.arrivedAt === null ? 'about' : 'reached'
  const markers = place === null ? { 'data-road-guide': '' } : { 'data-road-sign': place }
  return (
    <div {...markers} className="road-sign" data-late={late !== null || undefined}>
      <div className="road-sign-face">
        <span>{stop === null ? <><Warehouse strokeWidth={1.75} />{t('dockYard.scene.road.depot')}</> : <><i style={{ background: stopColor(stop.number), color: stopForeground(stop.number) }}>{stop.number}</i>{stop.name}</>}</span>
        {clock === null ? null : <b>{t(`dockYard.scene.road.${source}`, { time: clock })}</b>}
        {late === null ? null : <em>{t(`common.deadlineStatuses.${late}`)}</em>}
      </div>
    </div>
  )
}
