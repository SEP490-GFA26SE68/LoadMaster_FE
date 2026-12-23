import { BoxGeometry, TorusGeometry } from 'three'
import { CAB_FLOOR_DROP, cabLining } from './cab-lining'
import type { CabPen } from './cab-pen'
import type { SceneMaterials } from './materials'
import { gridOf } from './van-mesh'
import type { P3 } from './van-surface'

/**
 * Trong cabin xe tải, thấy qua kính trong: lót tối kín bốn phía, bảng điều khiển cong theo mặt trước, vô lăng bên trái (Việt Nam lái bên trái) và hai
 * ghế. Mọi mảnh nằm hẳn trong vỏ sơn, trước lưng cabin.
 */
const SEAT_TILT = 0.16

export function addCabInterior({ surface, detail, add }: CabPen, m: SceneMaterials) {
  if (!detail) return
  const { frontX, backX, beltY, shoulderY, mid, half, marks: [, corner] } = surface
  const floor = beltY - CAB_FLOOR_DROP, back = backX - 0.04, dash = frontX + 0.5
  const wide = half - 0.04
  const wall = (z: number): readonly [number, number] => [mid - z, mid + z]

  // Lót trụ và cửa, lưng cabin, trần và sàn
  add(cabLining(surface), m.chassis)
  add(gridOf(wall(wide), [floor, shoulderY], (z, y): P3 => [back, y, z]), m.chassis)
  add(gridOf(wall(wide - 0.05), [dash, back], (z, x): P3 => [x, shoulderY, z], true), m.chassis)
  add(gridOf(wall(wide), [dash - 0.2, back], (z, x): P3 => [x, floor, z]), m.wheel)

  // Bảng điều khiển: mặt đứng, mặt trên, rồi bám theo chân kính gió
  const across = [-0.96, -0.72, -0.36, 0, 0.36, 0.72, 0.96].map((part) => part * corner)
  const lip = (s: number) => surface.at(s, beltY + 0.02, -0.03)
  const edge = (s: number, y: number): P3 => [Math.max(dash, lip(s)[0] + 0.1), y, Math.min(Math.max(lip(s)[2], mid - wide), mid + wide)]
  add(gridOf(across, [0, 1, 2], (s, k) => (k === 0 ? edge(s, floor) : k === 1 ? edge(s, beltY + 0.05) : lip(s)), true), m.wheel)

  const seat = Math.min(backX - 0.18, dash + 0.8)
  for (const side of [-1, 1]) {
    const z = mid + side * half * 0.5
    const box = (size: P3, y: number) => new BoxGeometry(...size).translate(0, y, 0).rotateZ(-SEAT_TILT).translate(seat, floor + 0.3, z)
    add(new BoxGeometry(0.48, 0.16, 0.5).translate(seat - 0.22, floor + 0.3, z), m.trim)
    add(box([0.13, 0.62, 0.5], 0.3), m.trim)
    add(box([0.1, 0.18, 0.26], 0.72), m.trim)
  }
  const wheel = new TorusGeometry(0.21, 0.016, 4, 16).rotateY(Math.PI / 2).rotateZ(0.95)
  add(wheel.translate(dash + 0.14, beltY + 0.12, mid + half * 0.5), m.metal)
}
