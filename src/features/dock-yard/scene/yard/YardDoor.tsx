import { memo, type CSSProperties } from 'react'
import type { DockBay } from '../../dock-types'
import { queueImage } from '../scene-images'
import { LoadLayer } from './LoadLayer'
import { doorLook, type DoorLook } from './yard-view'
import { YardSign } from './YardSign'

/** Một cánh sau của thùng xe: mặt ngoài và mặt trong quay cùng trục, hai tay khoá. Cánh kia là ảnh gương. */
function TruckLeaf({ mirrored }: { mirrored: boolean }) {
  return (
    <i className={mirrored ? 'yard-leaf yard-leaf-mirrored' : 'yard-leaf'}>
      <i className="yard-l yard-leaf-inside" />
      <i className="yard-l yard-leaf-outside"><b /><b /></i>
    </i>
  )
}

/** Hình của một khoang cửa, từ tường ra trước. Chỉ là hình: mọi điều nó nói đều có ở bảng của cửa và ở bản chữ. */
function DoorArt({ look }: { look: DoorLook }) {
  return (
    <span aria-hidden className="yard-art">
      <i className="yard-l yard-wall" />
      <i className="yard-l yard-wall yard-wall-lit" />
      <i className="yard-l yard-wall-truck" />
      <i className="yard-l yard-daylight" />
      <i className="yard-l yard-shutter"><i /></i>
      <i className="yard-space"><i className="yard-depth">
        <i className="yard-truck">
          <i className="yard-l yard-truck-shade" />
          <i className="yard-l yard-truck-rear" />
          <LoadLayer step={look.cargo} />
          <i className="yard-l yard-tail" />
          <TruckLeaf mirrored={false} />
          <TruckLeaf mirrored />
        </i>
      </i></i>
      {look.belt ? (
        <>
          <i className="yard-l yard-belt" />
          <i className="yard-space yard-parcels"><i className="yard-depth">
            <i className="yard-l yard-parcel" />
            <i className="yard-l yard-parcel" />
          </i></i>
        </>
      ) : null}
      {look.queue > 0 ? <i key={look.queue} className="yard-l yard-queue" style={queueImage(look.queue)} /> : null}
      <i className="yard-l yard-lamp" />
    </span>
  )
}

const EMPTY: DoorLook = { shutter: 'shut', truck: 'out', leaves: 'open', tail: false, belt: false, queue: 0, cargo: 0, lamp: 'off' }

/** Một cửa của sân. Cửa không có chuyến (`bay` null) chỉ là tường. `drawn` tắt khi cửa ở ngoài khung nhìn: nút và bảng vẫn còn cho bàn phím. */
export const YardDoor = memo(function YardDoor({ bay, drawn, order, isOpen, onSelect }: {
  bay: DockBay | null
  drawn: boolean
  /** Nhịp sáng đèn ở lượt mở màn. */
  order: number
  isOpen: boolean
  onSelect: (code: string) => void
}) {
  const look = bay ? doorLook(bay) : EMPTY
  return (
    <div
      className="yard-door"
      data-lamp={look.lamp}
      data-shutter={look.shutter}
      data-truck={look.truck}
      data-leaves={look.leaves}
      data-tail={look.tail || undefined}
      data-open={isOpen || undefined}
      style={{ '--order': order } as CSSProperties}
    >
      {drawn ? <DoorArt look={look} /> : null}
      {bay ? (
        <button type="button" data-dock-bay={bay.code} onClick={() => onSelect(bay.code)} className="yard-hit">
          <YardSign bay={bay} />
        </button>
      ) : null}
      <i aria-hidden className="yard-l yard-dark" />
      <i aria-hidden className="yard-dim" />
    </div>
  )
})
