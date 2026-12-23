import { ExtrudeGeometry, Shape } from 'three'
import type { TruckLayout } from './truck-layout'

/** Thân cabin xe tải: đùn mặt cắt cạnh của hạng theo bề rộng cabin, vát mép nhẹ. */
export function truckCabBody({ cab }: TruckLayout) {
  const shape = new Shape()
  cab.profile.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)))
  shape.closePath()
  const bevel = 0.04
  return new ExtrudeGeometry(shape, { depth: cab.z[1] - cab.z[0] - bevel * 2 - 0.02, bevelEnabled: true, bevelSegments: 1,
    steps: 1, bevelSize: bevel, bevelThickness: 0.025 }).translate(0, 0, cab.z[0] + bevel + 0.01)
}

/** Kính chắn gió: tấm mỏng nằm trên cạnh kính của mặt cắt, nhô ra ngoài thân một chút. */
export function windshieldPose({ cab }: TruckLayout) {
  const [[x0, y0], [x1, y1]] = cab.windshield
  const dx = x1 - x0, dy = y1 - y0, slant = Math.hypot(dx, dy)
  const out = 0.02
  return {
    position: [(x0 + x1) / 2 - (dy / slant) * out, (y0 + y1) / 2 + (dx / slant) * out, (cab.z[0] + cab.z[1]) / 2] as const,
    rotation: [0, 0, -Math.atan2(dx, dy)] as const,
    size: [0.018, slant * 0.84, cab.z[1] - cab.z[0] - 0.36] as const,
  }
}
