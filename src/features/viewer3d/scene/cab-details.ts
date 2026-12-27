import type { BufferGeometry } from 'three'
import { addBumper, bumperArea } from './cab-bumper'
import { addFront } from './cab-front'
import { addGlazing } from './cab-glass'
import { addCabInterior } from './cab-interior'
import { addCabLamps, cabLampAreas } from './cab-lamps'
import { addMirrors } from './cab-mirror'
import { cabPen } from './cab-pen'
import { addRoof } from './cab-roof'
import { addSides } from './cab-sides'
import { cabSurface } from './cab-surface'
import type { SceneMaterials } from './materials'
import type { TruckLayout } from './truck-layout'

/**
 * Chi tiết của bốn cabin xe tải, gộp vào hình học màu theo đỉnh của xe (một lệnh vẽ). Mỗi nhóm một file, cùng vẽ trên mặt cong của
 * `cab-surface.ts` theo dáng khai ở `cab-looks.ts`; van có bộ riêng ở `van-details.ts`.
 */
export function addCabDetails(parts: BufferGeometry[], layout: TruckLayout, m: SceneMaterials, detail = true) {
  const surface = cabSurface(layout), pen = cabPen(parts, surface, detail)
  const bumper = bumperArea(surface, layout)
  addBumper(pen, bumper, m)
  addCabLamps(pen, cabLampAreas(surface, layout, bumper), m)
  addFront(pen, m)
  addGlazing(pen, m)
  addMirrors(pen, m)
  addSides(pen, layout, m)
  addRoof(pen, layout, m)
  addCabInterior(pen, m)
}
