import { cn } from '@/lib/utils'
import { SIDE_VIEW_MAX_PX, sideViewOf, type SideView, type SideViewSource } from './side-view'

/** Thân van liền khối: nối tiếp mũi xe cùng màu, có khe cửa và dải sáng dọc hông. */
function VanBody({ view }: { view: SideView }) {
  const { box } = view
  const bottom = box.y + box.height
  return (
    <>
      <path
        d={`M${box.x - 0.6} ${box.y}H${box.x + box.width - 3}Q${box.x + box.width} ${box.y} ${box.x + box.width} ${box.y + 4}V${bottom}H${box.x - 0.6}Z`}
        className="fill-cyan-600"
      />
      <rect x={box.x} y={box.y + 1.4} width={Math.max(0, box.width - 4)} height={1.6} className="fill-cyan-300" />
      <path
        d={`M${box.x + box.width * 0.06} ${box.y + 5}V${bottom - 2}M${box.x + box.width * 0.52} ${box.y + 5}V${bottom - 2}`}
        className="stroke-cyan-800" strokeWidth={0.8} fill="none"
      />
      <path d={`M${box.x + box.width * 0.06} ${box.y + box.height * 0.55}H${box.x + box.width - 1}`} className="stroke-cyan-700" strokeWidth={0.8} fill="none" />
    </>
  )
}

/** Gân dọc của vách thùng, cách đều. */
function ribs(view: SideView, gap: number, top = 2.5, bottom = 2.5): string {
  const { box } = view
  const count = Math.max(2, Math.round(box.width / gap))
  return Array.from({ length: count - 1 }, (_, i) => {
    const x = Math.round((box.x + (box.width * (i + 1)) / count) * 10) / 10
    return `M${x} ${box.y + top}V${box.y + box.height - bottom}`
  }).join('')
}

/** Thân xe tải theo kiểu thân: thùng kín vách sóng, mui bạt có ván thấp, lửng chỉ có thành, đông lạnh vách phẳng. */
function TruckBody({ view }: { view: SideView }) {
  const { box } = view
  if (view.body === 'TRUCK_FLATBED') {
    const height = Math.max(5, box.height * 0.28)
    const y = box.y + box.height - height
    return (
      <>
        <rect x={box.x} y={y - height * 0.9} width={1.8} height={height * 1.9} className="fill-n-600" />
        <rect x={box.x + 0.5} y={y} width={box.width - 1} height={height} className="fill-cyan-100 stroke-n-500" strokeWidth={1} />
        <path d={ribs({ ...view, box: { ...box, y, height } }, 14, 0.5, 0.5)} className="stroke-n-500" strokeWidth={1} fill="none" />
      </>
    )
  }
  const canvas = view.body === 'TRUCK_CANVAS'
  const board = canvas ? box.height * 0.26 : 0
  return (
    <>
      <rect
        x={box.x + 0.5} y={box.y + 0.5} width={box.width - 1} height={box.height - 1} rx={canvas ? 2.5 : 1}
        className={cn('stroke-n-500', canvas ? 'fill-cyan-100' : 'fill-n-25')} strokeWidth={1}
      />
      <rect x={box.x + 1.5} y={box.y + 1.5} width={box.width - 3} height={2} className={canvas ? 'fill-cyan-50' : 'fill-n-0'} />
      {view.body === 'TRUCK_REEFER' ? (
        <rect x={box.x + 1} y={box.y + box.height * 0.62} width={box.width - 2} height={2.4} className="fill-azure-500" />
      ) : (
        <path d={ribs(view, canvas ? 13 : 6, 4, board + 2)} className={canvas ? 'stroke-cyan-300' : 'stroke-n-200'} strokeWidth={1} fill="none" />
      )}
      {canvas ? (
        <rect x={box.x + 0.5} y={box.y + box.height - board} width={box.width - 1} height={board - 0.5} className="fill-n-200 stroke-n-500" strokeWidth={1} />
      ) : null}
      {/* Khung cửa sau */}
      <rect x={box.x + box.width - 2.6} y={box.y} width={2.6} height={box.height} className="fill-n-500" />
      <rect x={box.x} y={box.y + box.height - 2} width={box.width} height={2} className="fill-n-500" />
    </>
  )
}

/**
 * Xe nhìn ngang, dựng từ số đã khai của xe (`sideViewOf`, cùng bố cục với khung 3D): kiểu thân, số trục, cỡ bánh, cabin đổi theo
 * từng xe. Trang trí — tên, số đo và kiểu thân vẫn nằm ở chữ bên cạnh.
 */
export function VehicleSideView({ vehicle, className }: { vehicle: SideViewSource; className?: string }) {
  const view = sideViewOf(vehicle)
  return (
    <svg
      aria-hidden
      data-vehicle-side-view={view.body ?? 'VAN'}
      width={view.width}
      height={view.height + 2}
      viewBox={`0 0 ${view.width} ${view.height + 2}`}
      className={cn('flex-none overflow-visible', className)}
    >
      <ellipse cx={view.width / 2} cy={view.groundY + 0.6} rx={view.width / 2} ry={1.8} className="fill-n-200" />
      <rect {...view.frame} className={view.body ? 'fill-n-700' : 'fill-cyan-800'} />
      {view.body ? <TruckBody view={view} /> : <VanBody view={view} />}
      {view.reefer ? <rect {...view.reefer} rx={0.8} className="fill-n-300 stroke-n-600" strokeWidth={0.8} /> : null}
      <polygon points={view.cab} className={view.body ? 'fill-cyan-600 stroke-cyan-800' : 'fill-cyan-600'} strokeWidth={view.body ? 0.8 : 0} strokeLinejoin="round" />
      <polygon points={view.glass} className="fill-cyan-950" />
      {view.wheels.map((wheel) => (
        <g key={wheel.x}>
          <circle cx={wheel.x} cy={wheel.y} r={wheel.r + 0.9} className={view.body ? 'fill-n-700' : 'fill-cyan-900'} />
          <circle cx={wheel.x} cy={wheel.y} r={wheel.r} className="fill-n-900" />
          <circle cx={wheel.x} cy={wheel.y} r={wheel.r * 0.48} className="fill-n-300" />
          <circle cx={wheel.x} cy={wheel.y} r={wheel.r * 0.16} className="fill-n-700" />
        </g>
      ))}
    </svg>
  )
}

/** Chỗ của hình xe trong một dòng bảng: cùng bề rộng cho mọi dòng nên tên xe thẳng cột. */
export function VehicleSideViewSlot({ vehicle }: { vehicle: SideViewSource | null }) {
  return (
    <span className="flex flex-none items-end justify-start" style={{ width: SIDE_VIEW_MAX_PX }}>
      {vehicle && vehicle.innerLengthCm > 0 && vehicle.innerHeightCm > 0 && vehicle.innerWidthCm > 0 ? <VehicleSideView vehicle={vehicle} /> : null}
    </span>
  )
}
