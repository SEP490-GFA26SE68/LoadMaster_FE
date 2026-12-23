import { describe, expect, test } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import { DRIVE_CAMERA_FOV_DEG, driveFraming, driveShot } from '@/features/viewer3d/drive/drive-camera'
import { driveTimeline } from '@/features/viewer3d/drive/drive-timeline'
import type { DrivePhase } from '@/features/viewer3d/drive/drive-types'
import type { Insets } from '@/features/viewer3d/scene/frame-fit'
import { plannerFramePoints } from '@/features/viewer3d/scene/planner-frame'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'
import type { Vec3 } from '@/features/viewer3d/scene/units'
import { VEHICLE_BODY_STYLES } from '@/types/vehicle-body-style'

function vehicleOf(innerLengthCm: number, innerWidthCm: number, innerHeightCm: number, maxPayloadKg: number): VehicleConfig {
  return {
    id: 'VEHICLE-T', name: 'Xe', innerLengthCm, innerWidthCm, innerHeightCm, maxPayloadKg,
    doorWidthCm: innerWidthCm, doorHeightCm: innerHeightCm, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
  }
}
const vehicleFor = (style: string) => style.startsWith('VAN_') ? vehicleOf(245, 150, 135, 950) : vehicleOf(720, 230, 230, 8000)

/** Khung 3D còn trống: màn máy bàn có bảng số bên trái, máy tính bảng, điện thoại. */
const FRAMES: { width: number; height: number; insets: Insets }[] = [
  { width: 1440, height: 730, insets: { top: 0, right: 0, bottom: 0, left: 320 } },
  { width: 1366, height: 600, insets: { top: 0, right: 0, bottom: 64, left: 0 } },
  { width: 768, height: 860, insets: { top: 0, right: 0, bottom: 96, left: 0 } },
  { width: 390, height: 520, insets: { top: 0, right: 0, bottom: 0, left: 0 } },
]
const PHASES: DrivePhase[] = ['shut', 'depart', 'cruise', 'corner', 'straight', 'brake', 'open', 'clear', 'unload', 'restore', 'settle', 'finish']

function project(point: Vec3, position: Vec3, target: Vec3, size: { width: number; height: number }): [number, number] {
  const back = position.map((value, i) => value - target[i]!)
  const length = Math.hypot(...back), f = back.map((value) => value / length)
  const flat = Math.hypot(f[0]!, f[2]!)
  const right = [f[2]! / flat, 0, -f[0]! / flat]
  const up = [f[1]! * right[2]!, f[2]! * right[0]! - f[0]! * right[2]!, -f[1]! * right[0]!]
  const d = point.map((value, i) => value - position[i]!)
  const along = (axis: number[]) => d.reduce((sum, value, i) => sum + value * axis[i]!, 0)
  const perPx = 2 * Math.tan(DRIVE_CAMERA_FOV_DEG * Math.PI / 360) * -along(f) / size.height
  return [size.width / 2 + along(right) / perPx, size.height / 2 - along(up) / perPx]
}

const cases = VEHICLE_BODY_STYLES.flatMap((style) => FRAMES.flatMap((frame) => [0, 1].map((stopIndex) => ({ style, frame, stopIndex, w: frame.width }))))

describe('góc máy theo xe', () => {
  test.each(cases)('$style, khung $w px, điểm thứ $stopIndex: cả xe nằm trọn khung ở mọi chặng', ({ style, frame, stopIndex }) => {
    const vehicle = vehicleFor(style)
    const layout = truckLayout(vehicle, style)
    const centre: Vec3 = [vehicle.innerLengthCm / 200, vehicle.innerHeightCm / 200, vehicle.innerWidthCm / 200]
    const points = plannerFramePoints(vehicle, style).map((point): Vec3 => [point[0] - centre[0], point[1] - centre[1], point[2] - centre[2]])
    for (const phase of PHASES) {
      const { position, target } = driveFraming(vehicle, style, phase, stopIndex, frame)
      const screen = points.map((point) => project(point, position, target, frame))
      const xs = screen.map(([x]) => x), ys = screen.map(([, y]) => y)
      const { insets } = frame
      expect(Math.min(...xs), phase).toBeGreaterThanOrEqual(insets.left)
      expect(Math.max(...xs), phase).toBeLessThanOrEqual(frame.width - insets.right)
      expect(Math.min(...ys), phase).toBeGreaterThanOrEqual(insets.top)
      expect(Math.max(...ys), phase).toBeLessThanOrEqual(frame.height - insets.bottom)
      // Xe đủ to để nhìn, và máy quay không chui xuống mặt đường
      const share = Math.max((Math.max(...xs) - Math.min(...xs)) / (frame.width - insets.left - insets.right),
        (Math.max(...ys) - Math.min(...ys)) / (frame.height - insets.top - insets.bottom))
      expect(share, phase).toBeGreaterThan(0.6)
      expect(position[1] + centre[1] - layout.groundY, phase).toBeGreaterThan(1)
    }
  })

  test('điểm chẵn nhìn từ bên trái xe, điểm lẻ từ bên phải', () => {
    const vehicle = vehicleFor('TRUCK_BOX')
    for (const phase of PHASES) {
      const left = driveFraming(vehicle, 'TRUCK_BOX', phase, 0, FRAMES[0]!), right = driveFraming(vehicle, 'TRUCK_BOX', phase, 1, FRAMES[0]!)
      expect(left.position[2] - left.target[2]).toBeGreaterThan(0)
      expect(right.position[2] - right.target[2]).toBeLessThan(0)
    }
  })

  test('rời kho và dỡ hàng thấy cửa sau, chạy và vào cua thấy đầu xe', () => {
    const vehicle = vehicleFor('TRUCK_BOX')
    const side = (phase: DrivePhase) => {
      const { position, target } = driveFraming(vehicle, 'TRUCK_BOX', phase, 0, FRAMES[0]!)
      return Math.sign(position[0] - target[0])
    }
    for (const phase of ['shut', 'depart', 'open', 'unload'] as const) expect(side(phase)).toBe(1)
    for (const phase of ['cruise', 'corner', 'straight'] as const) expect(side(phase)).toBe(-1)
  })

  test('máy quay chỉ đổi góc vài lần mỗi điểm, không đổi giữa lúc dỡ', () => {
    const shots = driveTimeline([{ packages: 30, hasBlockers: true }]).spans.map((span) => driveShot(span.phase))
    const changes = shots.filter((shot, index) => index > 0 && shot !== shots[index - 1])
    expect(changes).toEqual(['cruise', 'corner', 'brake', 'dock', 'settle'])
  })
})
