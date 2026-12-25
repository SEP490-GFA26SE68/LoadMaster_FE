import { Triangle, Vector3, type BufferGeometry } from 'three'
import type { VehicleObstacle } from '@/domain/models'
import { truckLayout, type TruckLayout, type TruckLayoutInput } from '@/features/viewer3d/scene/truck-layout'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'

/** Mười một xe của bộ ảnh trước / sau: đủ bốn dáng van, bốn loại cabin và bốn thân xe tải. Kích thước lòng thùng cm, tải trọng kg. */
export const COOLING: VehicleObstacle = {
  id: 'OBS-1', type: 'COOLING_UNIT', xCm: 0, yCm: 40, zCm: 150, lengthCm: 30, widthCm: 120, heightCm: 30, loadBearing: false, maxTopLoadKg: null,
}
type Sample = { readonly name: string; readonly style: VehicleBodyStyle; readonly vehicle: TruckLayoutInput }
export const sample = (name: string, style: VehicleBodyStyle, l: number, w: number, h: number, maxPayloadKg: number, extra: Partial<TruckLayoutInput> = {}): Sample =>
  ({ name, style, vehicle: { innerLengthCm: l, innerWidthCm: w, innerHeightCm: h, maxPayloadKg, ...extra } })

export const VANS: readonly Sample[] = [
  sample('van flat', 'VAN_MINI_FLAT', 170, 127, 119, 500),
  sample('van hood', 'VAN_MINI_HOOD', 233, 150, 134, 945),
  sample('van mid', 'VAN_MID', 253, 176, 134, 1000),
  sample('van large', 'VAN_LARGE', 353, 178, 189, 1200),
]
export const TRUCKS: readonly Sample[] = [
  sample('box light', 'TRUCK_BOX', 357, 186, 190, 1900),
  sample('box medium', 'TRUCK_BOX', 600, 220, 210, 6000),
  sample('box heavy', 'TRUCK_BOX', 760, 235, 235, 9000),
  sample('box tandem', 'TRUCK_BOX', 960, 235, 240, 15000),
  sample('tarp', 'TRUCK_CANVAS', 430, 190, 190, 1900),
  sample('flatbed', 'TRUCK_FLATBED', 430, 190, 190, 1900),
  sample('reefer', 'TRUCK_REEFER', 507, 201, 190, 3500, { obstacles: [COOLING] }),
]
export const SAMPLES: readonly Sample[] = [...VANS, ...TRUCKS]
export const layoutOf = ({ vehicle, style }: Sample): TruckLayout => truckLayout(vehicle, style)

export function trianglesOf(geometry: BufferGeometry): number {
  return (geometry.index?.count ?? geometry.getAttribute('position').count) / 3
}

/** Duyệt từng tam giác, đỉnh dùng lại giữa các lần gọi. */
export function eachTriangle(geometry: BufferGeometry, visit: (triangle: Triangle, index: number) => void) {
  const position = geometry.getAttribute('position'), index = geometry.index
  const at = (i: number) => (index ? index.getX(i) : i)
  const triangle = new Triangle()
  for (let i = 0; i < trianglesOf(geometry); i++) {
    triangle.a.fromBufferAttribute(position, at(i * 3))
    triangle.b.fromBufferAttribute(position, at(i * 3 + 1))
    triangle.c.fromBufferAttribute(position, at(i * 3 + 2))
    visit(triangle, i)
  }
}

export function distanceTo(geometry: BufferGeometry, point: readonly [number, number, number]): number {
  const from = new Vector3(...point), near = new Vector3()
  let best = Infinity
  // Tam giác suy biến (đỉnh trùng) không có điểm gần nhất
  eachTriangle(geometry, (triangle) => {
    if (triangle.getArea() > 1e-10) best = Math.min(best, triangle.closestPointToPoint(from, near).distanceTo(from))
  })
  return best
}
