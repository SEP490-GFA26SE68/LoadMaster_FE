import { describe, expect, test } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import { fitFrame, fitInsetFrame, NO_INSETS, type Insets } from '@/features/viewer3d/scene/frame-fit'
import type { Vec3 } from '@/features/viewer3d/scene/units'
import { specFramePoints } from '@/features/viewer3d/scene/vehicle-spec-marks'

/** Khung xem trước xe có thanh góc nhìn nổi đè ở mép trên: camera canh xe vào phần khung còn trống dưới thanh. */

const FOV_DEG = 38
const MARGIN = 1.08

function vehicleOf(innerLengthCm: number, innerWidthCm: number, innerHeightCm: number, maxPayloadKg: number): VehicleConfig {
  return {
    id: 'VEHICLE-T', name: 'Xe', innerLengthCm, innerWidthCm, innerHeightCm, maxPayloadKg,
    doorWidthCm: innerWidthCm, doorHeightCm: innerHeightCm, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
  }
}

const VEHICLES = {
  van: vehicleOf(210, 150, 130, 900),
  'tải nhẹ': vehicleOf(430, 180, 190, 1900),
  'tải nặng': vehicleOf(960, 236, 258, 14000),
}
const PRESETS: Record<string, Vec3> = {
  'góc chéo': [8.5, 5.2, 7], 'bên hông': [0.001, 3, 9.5], 'cửa sau': [10.5, 2.5, 0.001], trên: [0, 11, 0.001],
}
/** Khung ở form xe 1.366 px, điện thoại 390 px (thanh hai hàng), trang chi tiết xe của máy chủ. */
const FRAMES = [
  { width: 460, height: 345, top: 76 },
  { width: 356, height: 400, top: 146 },
  { width: 1100, height: 520, top: 76 },
]

function centred(vehicle: VehicleConfig): Vec3[] {
  const c = [vehicle.innerLengthCm / 200, vehicle.innerHeightCm / 200, vehicle.innerWidthCm / 200]
  return specFramePoints(vehicle).map((p): Vec3 => [p[0] - c[0]!, p[1] - c[1]!, p[2] - c[2]!])
}

/** Chiếu điểm lên khung (px, gốc ở góc trên trái) với camera nhìn từ `position` vào `target`. */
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

const cases = Object.entries(VEHICLES).flatMap(([name, vehicle]) =>
  Object.entries(PRESETS).flatMap(([preset, direction]) => FRAMES.map((frame) => ({ name, vehicle, preset, direction, frame }))))

describe('fitInsetFrame', () => {
  test.each(cases)('$name · $preset · $frame.width × $frame.height: cả xe nằm dưới thanh và trong khung', ({ vehicle, direction, frame }) => {
    const points = centred(vehicle)
    const insets: Insets = { ...NO_INSETS, top: frame.top }
    const { position, target } = fitInsetFrame(points, direction, { fovDeg: FOV_DEG, ...frame, insets, margin: MARGIN, minDistance: 0.1 })
    const screen = points.map((point) => project(point, position, target, frame))
    const top = Math.min(...screen.map(([, y]) => y)), bottom = Math.max(...screen.map(([, y]) => y))
    const left = Math.min(...screen.map(([x]) => x)), right = Math.max(...screen.map(([x]) => x))
    expect(top).toBeGreaterThanOrEqual(frame.top)
    expect(bottom).toBeLessThanOrEqual(frame.height)
    expect(left).toBeGreaterThanOrEqual(0)
    expect(right).toBeLessThanOrEqual(frame.width)
    // Không lùi xa hơn cần thiết: hình lấp ít nhất một chiều của phần khung còn trống (lề 1,08 = 92,6 %)
    const filled = Math.max((bottom - top) / (frame.height - frame.top), (right - left) / frame.width)
    expect(filled).toBeGreaterThan(0.88)
    // … và nằm giữa phần khung còn trống, không dồn về một mép
    expect(Math.abs((top + bottom) / 2 - (frame.top + frame.height) / 2)).toBeLessThan(6)
    expect(Math.abs((left + right) / 2 - frame.width / 2)).toBeLessThan(6)
  })

  test('không có lề thì đúng như fitFrame', () => {
    const points = centred(VEHICLES['tải nặng']), direction = PRESETS['góc chéo']!
    const tanHalfV = Math.tan(FOV_DEG * Math.PI / 360)
    const fit = fitFrame(points, direction, { tanHalfV, tanHalfH: tanHalfV * 460 / 345, margin: MARGIN, minDistance: 3 })
    const { position, target } = fitInsetFrame(points, direction, {
      fovDeg: FOV_DEG, width: 460, height: 345, insets: NO_INSETS, margin: MARGIN, minDistance: 3,
    })
    expect(target).toStrictEqual(fit.target)
    const scale = fit.distance / Math.hypot(...direction)
    position.forEach((value, i) => expect(value).toBeCloseTo(target[i]! + direction[i]! * scale, 9))
  })

  test('thanh cao hơn hai phần năm khung thì lề dừng ở hai phần năm: camera không lùi ra vô tận', () => {
    const points = centred(VEHICLES.van), direction = PRESETS['bên hông']!
    const at = (top: number) => fitInsetFrame(points, direction, {
      fovDeg: FOV_DEG, width: 356, height: 200, insets: { ...NO_INSETS, top }, margin: MARGIN, minDistance: 0.1,
    })
    expect(at(190)).toStrictEqual(at(80))
  })
})
