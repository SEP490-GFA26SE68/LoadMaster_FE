import type { BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { reeferFans, type ReeferBox } from './reefer-box'
import { partAdders } from './truck-chassis'

/** Mảnh vẽ của dàn lạnh; cỡ và chỗ đặt ở `reefer-box.ts`. */
export function addReefer(parts: BufferGeometry[], unit: ReeferBox, m: SceneMaterials) {
  const { box, cylinder } = partAdders(parts)
  const { x, y, z } = unit
  const cx = (x[0] + x[1]) / 2, cz = (z[0] + z[1]) / 2
  const sx = x[1] - x[0], sy = y[1] - y[0], sz = z[1] - z[0]
  // Vỏ hai bậc cho cạnh trên, dưới lùi vào; khay hứng nước dưới đáy
  box([sx, sy * 0.8, sz], [cx, y[0] + sy * 0.5, cz], m.insulated)
  box([sx * 0.82, sy, sz * 0.94], [cx + sx * 0.09, y[0] + sy * 0.5, cz], m.insulated)
  box([sx * 0.7, 0.03, sz * 0.8], [cx + sx * 0.12, y[0] - 0.012, cz], m.chassis)
  box([0.012, sy * 0.76, sz * 0.92], [x[0] - 0.004, y[0] + sy * 0.5, cz], m.chassis)
  for (const { center: [fx, fy, fz], radius } of reeferFans(unit)) {
    cylinder(radius * 1.12, 0.014, 'x', [fx, fy, fz], m.metal, 20)
    cylinder(radius, 0.018, 'x', [fx - 0.002, fy, fz], m.wheel, 20)
    cylinder(radius * 0.22, 0.03, 'x', [fx - 0.004, fy, fz], m.metal, 10)
    for (const [w, h] of [[radius * 1.9, 0.014], [0.014, radius * 1.9]] as const) box([0.02, h, w], [fx - 0.004, fy, fz], m.metal)
  }
  for (let i = 0; i < 3; i++) box([0.016, 0.012, sz * 0.8], [x[0] - 0.008, y[0] + sy * (0.13 + i * 0.045), cz], m.metal)
}
