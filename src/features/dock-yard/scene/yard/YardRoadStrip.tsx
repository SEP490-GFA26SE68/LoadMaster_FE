import type { CSSProperties } from 'react'
import { useFormat, useT } from '@/lib/i18n'
import { MockTag } from '../../MockTag'
import { roadVars } from '../scene-images'
import type { RoadTruck } from './yard-road'
import { roadSlots, type Light } from './yard-view'

/** Cảnh đường dựng cao 12,2 m, xe dài 9,7 m. */
const ROAD_M = 12.2
const TRUCK_M = 9.7
/** Nhãn "08:30 · 1 / 3 điểm" cần chừng này để không đè nhãn kế bên. */
const LABEL_PX = 168

/** Dải đường dưới sân: mỗi xe đang chạy đứng theo phần tuyến đã đi. Chỉ là hình — cửa của chuyến và bản chữ nói cùng điều đó. */
export function YardRoadStrip({ trucks, width, height, light }: { trucks: readonly RoadTruck[]; width: number; height: number; light: Light }) {
  const t = useT()
  const format = useFormat()
  const metre = height / ROAD_M
  const truck = TRUCK_M * metre
  const road = roadSlots(trucks.map(({ progress }) => progress), { width, truck, gap: Math.max(LABEL_PX, truck + 24) })

  return (
    <div aria-hidden tabIndex={-1} className="yard-road" style={{ height, '--n': `${metre}px`, ...roadVars(light) } as CSSProperties}>
      <div className="yard-road-view" style={{ width: road.width }}>
        <div className="yard-road-sky" />
        <div className="yard-road-layer yard-road-ridge" />
        <div className="yard-road-layer yard-road-fields" />
        <div className="yard-road-layer yard-road-lane" />
        {trucks.map(({ code, departureAt, done, total }, index) => (
          <div key={code} className="yard-road-truck" style={{ transform: `translate3d(${road.slots[index] ?? 0}px, 0, 0)` }}>
            <span className="yard-road-label">
              {departureAt === null ? null : <b>{format.time(departureAt)}</b>}
              {t('dockYard.scene.stopsDone', { done: format.integer(done), total: format.integer(total) })}
            </span>
            <i className="yard-road-wheel yard-road-wheel-rear" />
            <i className="yard-road-wheel yard-road-wheel-front" />
            <i className="yard-road-body" />
          </div>
        ))}
      </div>
      <p className="yard-road-note">
        <span>{t('dockYard.scene.roadNote')}</span>
        {trucks.some(({ isMockResult }) => isMockResult) ? <MockTag /> : null}
      </p>
    </div>
  )
}
