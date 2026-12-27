import { describe, expect, test } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import { CUE_LABEL, placeRearDoorCue, rearDoorCue } from '@/features/viewer3d/operations/rear-door-cue'
import { PRESET_POSITIONS } from '@/features/viewer3d/scene/camera-presets'
import { fitInsetFrame, type Insets } from '@/features/viewer3d/scene/frame-fit'
import { plannerFramePoints, PLANNER_FRAME_MARGIN } from '@/features/viewer3d/scene/planner-frame'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'
import type { Vec3 } from '@/features/viewer3d/scene/units'

/** Planner canh xe vào phần khung còn trống giữa thẻ điểm giao (trái) và hàng nút (dưới), không vào hộp bao rộng rãi quanh tâm thùng. */

const FOV_DEG = 38
const ANGLED: Vec3 = [8.5, 5.2, 7]
const PRESETS: Record<string, Vec3> = {
  'góc chéo': ANGLED, trước: PRESET_POSITIONS.truoc, 'bên hông': [0.001, 3, 9.5], 'cửa sau': [10.5, 2.5, 0.001], 'gầm xe': [5.5, -4.2, 7],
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

function fromCenter(vehicle: VehicleConfig, [x, y, z]: Vec3): Vec3 {
  return [x - vehicle.innerLengthCm / 200, y - vehicle.innerHeightCm / 200, z - vehicle.innerWidthCm / 200]
}

function centred(vehicle: VehicleConfig): Vec3[] {
  return plannerFramePoints(vehicle).map((point) => fromCenter(vehicle, point))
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

type Frame = { width: number; height: number; insets: Insets }

/** Chỗ trên màn (px) của từng điểm cảnh khi Planner đã canh xe theo hướng nhìn `direction`. */
function screenOf(vehicle: VehicleConfig, direction: Vec3, frame: Frame, points: Vec3[] = plannerFramePoints(vehicle)): [number, number][] {
  const { position, target } = fitInsetFrame(centred(vehicle), direction, { fovDeg: FOV_DEG, ...frame, margin: PLANNER_FRAME_MARGIN, minDistance: 3 })
  return points.map((point) => project(fromCenter(vehicle, point), position, target, frame))
}

function screenBox(vehicle: VehicleConfig, direction: Vec3, frame: Frame) {
  const screen = screenOf(vehicle, direction, frame)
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

  test.each(Object.entries(VEHICLES))('góc Trước nhìn chếch ba phần tư: %s lộ cả mặt trước lẫn hông xe', (_, vehicle) => {
    const { cab } = truckLayout(vehicle), y = (cab.bottomY + cab.topY) / 2
    const [right, left] = screenOf(vehicle, PRESET_POSITIONS.truoc, FRAMES[0]!, [[cab.frontX, y, cab.z[0]], [cab.frontX, y, cab.z[1]]])
    const whole = screenBox(vehicle, PRESET_POSITIONS.truoc, FRAMES[0]!)
    const face = Math.abs(left![0] - right![0]) / (whole.right - whole.left)
    expect(face).toBeGreaterThan(0.2)
    expect(face).toBeLessThan(0.6)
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

describe('nhãn "Cửa sau / Hướng dỡ"', () => {
  const names = Object.keys(VEHICLES) as (keyof typeof VEHICLES)[]

  /** Chỗ nhãn đứng trên màn khi Planner canh khung ở một góc nhìn: mép trái, phải của nhãn, điểm neo và bốn góc khung cửa, px. */
  function cueAt(name: keyof typeof VEHICLES, preset: Vec3, frame: (typeof FRAMES)[number]) {
    const vehicle = VEHICLES[name]
    const c = [vehicle.innerLengthCm / 200, vehicle.innerHeightCm / 200, vehicle.innerWidthCm / 200]
    const { position, target } = fitInsetFrame(centred(vehicle), preset, { fovDeg: FOV_DEG, ...frame, margin: PLANNER_FRAME_MARGIN, minDistance: 3 })
    const at = (point: readonly number[]) => project(point.map((value, i) => value - c[i]!) as unknown as Vec3, position, target, frame)
    const sight = position.map((value, i) => value - target[i]!)
    const cue = rearDoorCue(vehicle)
    const door = cue.door.map(at), anchor = at(cue.anchor)
    const [x, y] = placeRearDoorCue({ anchor, door, outside: cue.outside.map(at), frame, lookingDown: sight[1]! / Math.hypot(...sight) })
    return { left: x - CUE_LABEL.width / 2, right: x + CUE_LABEL.width / 2, x, y, anchor, door }
  }

  /** Các điểm dọc mép sàn và mép nóc của khung cửa */
  function doorEdges(door: readonly (readonly [number, number])[]): [number, number][] {
    return [[door[0]!, door[1]!], [door[2]!, door[3]!]].flatMap(([a, b]) =>
      Array.from({ length: 201 }, (_, i): [number, number] => [a![0] + (b![0] - a![0]) * i / 200, a![1] + (b![1] - a![1]) * i / 200]))
  }

  test.each(names)('góc Trên: %s — nhãn đứng hẳn sau lòng thùng, không che kiện cuối, còn trọn trong khung', (name) => {
    for (const frame of FRAMES) {
      const cue = cueAt(name, [0.001, 11, 0.01], frame)
      // Góc Trên lệch vài độ quanh trục đứng nên mép cửa trên màn hơi nghiêng: xét đúng đoạn mép nằm cùng hàng với nhãn
      const beside = doorEdges(cue.door).filter(([, y]) => y >= cue.y && y <= cue.y + CUE_LABEL.height)
      expect(beside.length).toBeGreaterThan(0)
      expect(cue.left).toBeGreaterThan(Math.max(...beside.map(([x]) => x)))
      expect(cue.right).toBeLessThanOrEqual(frame.width)
    }
  })

  test.each(Object.keys(PRESETS))('góc %s: nhãn ở nguyên điểm neo trên sàn', (preset) => {
    for (const name of names) {
      const { x, y, anchor } = cueAt(name, PRESETS[preset]!, FRAMES[0]!)
      expect([x, y]).toEqual([anchor[0], anchor[1]])
    }
  })

  test('nhìn thẳng xuống mà xe quay hướng khác: nhãn dời theo hướng dỡ, không đi ra ngoài khung', () => {
    const door = [[400, 300], [500, 300], [400, 340], [500, 340]] as const
    const frame = { width: 900, height: 700 }
    // Hướng dỡ đi xuống màn: cả nhãn nằm dưới mép cửa
    const below = placeRearDoorCue({ anchor: [450, 320], door, outside: [[450, 320], [450, 420]], frame, lookingDown: 1 })
    expect(below[0]).toBeCloseTo(450, 6)
    expect(below[1]).toBeGreaterThan(340)
    // Hướng dỡ đi lên: mép dưới của nhãn nằm trên mép cửa
    const above = placeRearDoorCue({ anchor: [450, 320], door, outside: [[450, 320], [450, 220]], frame, lookingDown: 1 })
    expect(above[1] + CUE_LABEL.height).toBeLessThan(300)
    // Không đủ chỗ ngoài cửa: nhãn dừng ở mép khung
    const edge = placeRearDoorCue({ anchor: [450, 320], door, outside: [[450, 320], [550, 320]], frame: { width: 540, height: 700 }, lookingDown: 1 })
    expect(edge[0] + CUE_LABEL.width / 2).toBeLessThanOrEqual(540)
  })
})
