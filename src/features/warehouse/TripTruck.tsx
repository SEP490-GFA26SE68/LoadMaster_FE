import '@/components/plan/plan.css'
import { TRUCK_SLOTS } from '@/components/plan/plan-load'
import { truckDrawing, type TruckDrawing } from '@/components/plan/truck-geometry'

const DRAWING = truckDrawing()
/** Khung vừa khít chiếc xe: bản vẽ gốc chừa chỗ cho kiện tràn ngoài cửa, ở kho không có kiện nào như vậy. */
const VIEW_BOX = tightViewBox(DRAWING)

function tightViewBox({ back, front }: TruckDrawing): string {
  const points = [...back, ...front].flatMap((part) => part.points.split(' ').map((pair) => pair.split(',').map(Number)))
  const xs = points.map(([x = 0]) => x), ys = points.map(([, y = 0]) => y)
  const minX = Math.min(...xs) - 2, minY = Math.min(...ys) - 2
  return [minX, minY, Math.max(...xs) + 2 - minX, Math.max(...ys) + 2 - minY].map((value) => value.toFixed(1)).join(' ')
}

/**
 * Chiếc xe của một chuyến ở danh sách kho: thùng đầy đúng phần kiện **đã lên xe** (`loaded` / `total`) — chưa xếp kiện nào là thùng rỗng.
 * Hình không đo xe nào và `aria-hidden`: số kiện đã nói bằng chữ trên thẻ. Kiện tô thang azure ("đang chạy"), không mượn màu điểm giao.
 */
export function TripTruck({ loaded, total }: { loaded: number; total: number }) {
  const inside = total <= 0 ? 0 : Math.min(TRUCK_SLOTS, Math.ceil((loaded / total) * TRUCK_SLOTS))
  const boxes = DRAWING.slots.slice(0, inside).toSorted((a, b) => a.depth - b.depth)
  return (
    <div aria-hidden="true" data-truck-fill={inside} className="plan-truck hidden w-44 flex-none self-center sm:block lg:w-52">
      <svg viewBox={VIEW_BOX} className="block h-auto w-full">
        {DRAWING.back.map((part) => <polygon key={part.key} className={part.className} points={part.points} />)}
        {boxes.map((box) => (
          <g key={box.key} className="stroke-azure-700" strokeWidth={1}>
            <polygon className="fill-azure-700" points={box.faces.left} />
            <polygon className="fill-azure-500" points={box.faces.right} />
            <polygon className="fill-azure-200" points={box.faces.top} />
          </g>
        ))}
        {DRAWING.front.map((part) => <polygon key={part.key} className={part.className} points={part.points} />)}
      </svg>
    </div>
  )
}
