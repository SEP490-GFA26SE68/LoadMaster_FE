import { CylinderGeometry, LatheGeometry, Vector2, type BufferGeometry } from 'three'
import type { SceneMaterials } from './materials'
import { tintGeometry } from './tint-geometry'
import type { TruckLayout } from './truck-layout'
import { mergedFlat } from './van-mesh'
import type { P2 } from './van-shape'

/**
 * Bánh xe van: lốp vai tròn có rãnh, vành thép dập và nắp moay-ơ — khác bánh xe tải (mâm sâu, 10 ốc, gai lớn). Dựng ở bán kính 0,5 và
 * rộng 0,3 quanh trục y rồi co về đúng `wheelRadius` × `tireWidth`; một hình học instanced cho mọi bánh, hai mặt như nhau.
 */
const BASE_RADIUS = 0.5
const BASE_WIDTH = 0.3

/** Nửa mặt cắt [bán kính, cao dọc trục], đi theo y tăng để mặt lốp hướng ra ngoài. */
const TIRE: readonly P2[] = [
  [0.345, -0.118], [0.4, -0.15], [0.46, -0.143], [0.487, -0.115], [0.5, -0.07], [0.5, -0.036], [0.491, -0.032], [0.491, -0.02], [0.5, -0.016],
  [0.5, 0.016], [0.491, 0.02], [0.491, 0.032], [0.5, 0.036], [0.5, 0.07], [0.487, 0.115], [0.46, 0.143], [0.4, 0.15], [0.345, 0.118],
]
const TIRE_SIMPLE: readonly P2[] = [[0.345, -0.118], [0.4, -0.15], [0.46, -0.143], [0.5, -0.07], [0.5, 0.07], [0.46, 0.143], [0.4, 0.15], [0.345, 0.118]]
/** Vành: từ mép lốp vào tâm, mặt hướng +y; lõm ở vòng lỗ, gồ lên ở nắp moay-ơ. */
const RIM: readonly P2[] = [[0.35, 0.118], [0.335, 0.128], [0.318, 0.1], [0.3, 0.07], [0.2, 0.082], [0.13, 0.1], [0.1, 0.122], [0.055, 0.128], [0, 0.128]]
const RIM_SIMPLE: readonly P2[] = [[0.35, 0.118], [0.3, 0.07], [0.13, 0.1], [0, 0.128]]
const HOLES = 8
const NUTS = 5

const lathe = (points: readonly P2[], segments: number) => new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), segments)

function around(count: number, radius: number, offset: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + offset) / count) * Math.PI * 2
    return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const
  })
}

/** Một mặt vành (hướng +y). */
function rimFace(m: SceneMaterials, segments: number, detail: boolean): BufferGeometry[] {
  const parts = [tintGeometry(lathe(detail ? RIM : RIM_SIMPLE, segments), m.metal)]
  if (!detail) return parts
  const disc = (top: number, bottom: number, tall: number, sides: number, at: readonly [number, number, number], color: string) =>
    parts.push(tintGeometry(new CylinderGeometry(top, bottom, tall, sides).translate(...at), color))
  for (const [x, z] of around(HOLES, 0.25, 0.5)) disc(0.034, 0.034, 0.008, 12, [x, 0.077, z], m.wheel)
  for (const [x, z] of around(NUTS, 0.15, 0)) disc(0.014, 0.014, 0.02, 6, [x, 0.098, z], m.chassis)
  disc(0.07, 0.085, 0.014, 20, [0, 0.134, 0], m.chassis)
  disc(0.03, 0.034, 0.008, 16, [0, 0.144, 0], m.light)
  return parts
}

export function vanWheel(layout: TruckLayout, m: SceneMaterials, detail: boolean): BufferGeometry {
  const segments = detail ? 36 : 14
  const parts = [
    tintGeometry(lathe(detail ? TIRE : TIRE_SIMPLE, segments), m.wheel),
    ...rimFace(m, segments, detail),
    ...rimFace(m, segments, detail).map((part) => part.rotateX(Math.PI)),
  ]
  return mergedFlat(parts).scale(layout.wheelRadius / BASE_RADIUS, layout.tireWidth / BASE_WIDTH, layout.wheelRadius / BASE_RADIUS)
}
