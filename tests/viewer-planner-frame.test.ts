import { describe, expect, test } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import { fitInsetFrame, type Insets } from '@/features/viewer3d/scene/frame-fit'
import { plannerFramePoints, PLANNER_FRAME_MARGIN } from '@/features/viewer3d/scene/planner-frame'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'
import type { Vec3 } from '@/features/viewer3d/scene/units'

/** Planner canh xe vào phần khung còn trống giữa thẻ điểm giao (trái) và hàng nút (dưới), không vào hộp bao rộng rãi quanh tâm thùng. */

const FOV_DEG = 38
const ANGLED: Vec3 = [8.5, 5.2, 7]
const PRESETS: Record<string, Vec3> = {
  'góc chéo': ANGLED, trước: [-7.5, 6.5, 0.001], 'bên hông': [0.001, 3, 9.5], 'cửa sau': [10.5, 2.5, 0.001], 'gầm xe': [5.5, -4.2, 7],
}

function vehicleOf(innerLengthCm: number, innerWidthCm: number, innerHeightCm: number, maxPayloadKg: number): VehicleConfig {
  return {
    id: 'VEHICLE-T', name: 'Xe', innerLengthCm, innerWidthCm, innerHeightCm, maxPayloadKg,
    doorWidthCm: innerWidthCm, doorHeightCm: innerHeightCm, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
  }
}

const VEHICLES = {
  van: vehicleOf(210, 150, 130, 900),
  'tải 6 m': vehicleOf(600, 220, 220, 5000),
  'tải nặng': vehicleOf(960, 236, 258, 14000),
}
/** Khung 3D của Planner ở màn 1.440 × 900 và 1.366 × 768 */
const FRAMES = [
  { width: 1440, height: 730, insets: { top: 0, right: 0, bottom: 64, left: 320 } },
  { width: 1366, height: 600, insets: { top: 0, right: 0, bottom: 64, left: 320 } },
]

function centred(vehicle: VehicleConfig): Vec3[] {
  const c = [vehicle.innerLengthCm / 200, vehicle.innerHeightCm / 200, vehicle.innerWidthCm / 200]
  return plannerFramePoints(vehicle).map((p): Vec3 => [p[0] - c[0]!, p[1] - c[1]!, p[2] - c[2]!])
}

function project(point: Vec3, position: Vec3, target: Vec3, size: { width: number; height: number }): [number, number] {
  const forward = position.map((value, i) => value - target[i]!)
  const length = Math.hypot(...forward), f = forward.map((value) => value / length)
  const flat = Math.hypot(f[0]!, f[2]!)
  const right = [f[2]! / flat, 0, -f[0]! / flat]
  const up = [f[1]! * right[2]!, f[2]! * right[0]! - f[0]! * right[2]!, -f[1]! * right[0]!]
  const d = point.map((value, i) => value - position[i]!)
  const along = (axis: number[]) => d.reduce((sum, value, i) => sum + value * axis[i]!, 0)
  const depth = -along(f), perPx = 2 * Math.tan(FOV_DEG * Math.PI / 360) * depth / size.height
  return [size.width / 2 + along(right) / perPx, size.height / 2 - along(up) / perPx]
}

function screenBox(vehicle: VehicleConfig, direction: Vec3, frame: { width: number; height: number; insets: Insets }) {
  const points = centred(vehicle)
  const { position, target } = fitInsetFrame(points, direction, { fovDeg: FOV_DEG, ...frame, margin: PLANNER_FRAME_MARGIN, minDistance: 3 })
  const screen = points.map((point) => project(point, position, target, frame))
  return {
    left: Math.min(...screen.map(([x]) => x)), right: Math.max(...screen.map(([x]) => x)),
    top: Math.min(...screen.map(([, y]) => y)), bottom: Math.max(...screen.map(([, y]) => y)),
  }
}

const cases = Object.entries(VEHICLES).flatMap(([name, vehicle]) =>
  Object.entries(PRESETS).flatMap(([preset, direction]) => FRAMES.map((frame) => ({ name, vehicle, preset, direction, frame }))))

describe('khung nhìn của Planner', () => {
  test.each(cases)('$name · $preset · $frame.width px: cả xe nằm trong phần khung còn trống', ({ vehicle, direction, frame }) => {
    const box = screenBox(vehicle, direction, frame)
    expect(box.left).toBeGreaterThanOrEqual(frame.insets.left)
    expect(box.right).toBeLessThanOrEqual(frame.width)
    expect(box.top).toBeGreaterThanOrEqual(0)
    expect(box.bottom).toBeLessThanOrEqual(frame.height - frame.insets.bottom)
  })

  test('màn 1.440 × 900, góc chéo: xe tải chiếm ít nhất một nửa bề ngang khung', () => {
    const { left, right } = screenBox(VEHICLES['tải 6 m'], ANGLED, FRAMES[0]!)
    expect((right - left) / 1440).toBeGreaterThanOrEqual(0.5)
  })

  test('điểm canh phủ từ mũi cabin tới cửa sau và từ mặt đất tới nóc', () => {
    const vehicle = VEHICLES['tải 6 m'], layout = truckLayout(vehicle)
    const points = plannerFramePoints(vehicle)
    expect(Math.min(...points.map((p) => p[0]))).toBeCloseTo(layout.footprint.x[0], 5)
    expect(Math.max(...points.map((p) => p[0]))).toBeGreaterThan(6)
    expect(Math.min(...points.map((p) => p[1]))).toBeCloseTo(layout.groundY, 5)
    expect(Math.max(...points.map((p) => p[1]))).toBeGreaterThanOrEqual(2.2)
  })
})
