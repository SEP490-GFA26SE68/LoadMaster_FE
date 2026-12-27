import { Euler, PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import { revisionThumbnail } from '@/components/revision-thumbnail'
import type { PackagePlacement } from '@/domain/models'
import { topViewOf } from '@/features/fleet/vehicle-top-view'
import type { LoadPlan } from '@/features/optimization/load-plans-backend-api'
import { serverPlanThumbnail } from '@/features/trips/server-plan-thumbnail'
import { axisDirection, axisRotation, draggedPosition } from '@/features/viewer3d/editor/drag-math'
import { floorGridPoints } from '@/features/viewer3d/editor/floor-grid'
import { editorShortcut } from '@/features/viewer3d/editor/shortcuts'
import { PRESET_POSITIONS } from '@/features/viewer3d/scene/camera-presets'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { truckBodyShell } from '@/features/viewer3d/scene/truck-body-shells'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'
import { AXIS_DIRECTION, boxCenter, boxCorners, containerCenter, scenePoint, sceneZ } from '@/features/viewer3d/scene/units'
import { vanRibs } from '@/features/viewer3d/scene/van-ribs'
import { vanSurface } from '@/features/viewer3d/scene/van-surface'
import type { CameraPreset } from '@/features/viewer3d/viewer-types'
import { createProjector } from '@/lib/isometric'
import { twoCartonRequest, twoCartonResult } from '@/test/mock-db-samples'

/**
 * Trái phải của khung 3D (đợt 6): đứng ở cửa sau nhìn vào thùng thì vách trái (y = 0) nằm bên trái, đúng như chữ trên màn
 * và Spec mục 4. Hình nào có trái phải đều được chiếu ra màn ở đây, để một phép soi gương không lọt lại lần nữa.
 */
const VEHICLE = { innerLengthCm: 720, innerWidthCm: 235, innerHeightCm: 240 }
const W = VEHICLE.innerWidthCm
const AXES = ['x', 'y', 'z'] as const
const at = (x: number, y: number, z: number) => ({ x, y, z })

/** Toạ độ màn (−1 … 1; x sang phải, y lên trên) của một điểm cm, nhìn từ một góc nhìn của khung 3D 1440 × 900. */
function onScreen(preset: CameraPreset, point: ReturnType<typeof at>) {
  const camera = new PerspectiveCamera(38, 1440 / 900, 0.1, 100)
  camera.position.set(...PRESET_POSITIONS[preset])
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return new Vector3(...scenePoint(point, W)).sub(new Vector3(...containerCenter(VEHICLE))).project(camera)
}

describe('chiếu ra màn', () => {
  test('góc Cửa sau: vách trái (y = 0) ở nửa trái màn, vách phải (y = W) ở nửa phải, sàn dưới nóc', () => {
    expect(onScreen('cua-sau', at(700, 0, 100)).x).toBeLessThan(0)
    expect(onScreen('cua-sau', at(700, W, 100)).x).toBeGreaterThan(0)
    expect(onScreen('cua-sau', at(700, 100, 0)).y).toBeLessThan(onScreen('cua-sau', at(700, 100, 240)).y)
  })

  test.each(['tren', 'goc-cheo'] as const)('góc %s: phím ↑ là y tăng và kiện đi lên trên màn', (preset) => {
    const keys = { ctrlKey: false, metaKey: false, shiftKey: false, altKey: false }
    expect(editorShortcut({ key: 'ArrowUp', ...keys })).toMatchObject({ kind: 'nudge', axis: 'y', direction: 1 })
    expect(editorShortcut({ key: 'ArrowDown', ...keys })).toMatchObject({ kind: 'nudge', axis: 'y', direction: -1 })
    expect(onScreen(preset, at(360, 200, 0)).y).toBeGreaterThan(onScreen(preset, at(360, 40, 0)).y)
  })
})

describe('phép đổi trục', () => {
  test('là phép quay (định thức +1), không phải phép soi gương', () => {
    const [x, y, z] = AXES.map((axis) => new Vector3(...AXIS_DIRECTION[axis]))
    expect(x!.clone().cross(y!).dot(z!)).toBe(1)
    const origin = new Vector3(...scenePoint(at(100, 100, 100), W))
    for (const axis of AXES) {
      const moved = new Vector3(...scenePoint({ ...at(100, 100, 100), [axis]: 110 }, W)).sub(origin)
      moved.toArray().forEach((value, i) => expect(value).toBeCloseTo(0.1 * AXIS_DIRECTION[axis][i]!, 9))
    }
  })

  test('hộp đổi trục vẫn có góc nhỏ trước góc lớn và nằm trọn trong bề rộng thùng', () => {
    const box = (y: number, widthCm: number) => boxCorners({ position: at(0, y, 0), lengthCm: 100, widthCm, heightCm: 40 }, W)
    for (const [y, width] of [[0, W], [0, 60], [W - 60, 60], [80, 45.5]] as const) {
      const [min, max] = box(y, width)
      min.forEach((value, i) => expect(value).toBeLessThan(max[i]!))
      expect(max[2] - min[2]).toBeCloseTo(width / 100, 9)
    }
    expect(box(0, 60)[1][2]).toBeCloseTo(2.35, 9)
    expect(box(W - 60, 60)[0][2]).toBeCloseTo(0, 9)
  })
})

describe('kéo kiện', () => {
  const FROM = at(120, 60, 30)
  test.each(AXES)('mũi tên %s chỉ đúng chiều tăng của số cm và kiện theo đúng con trỏ', (axis) => {
    const delta = axisDirection(axis).multiplyScalar(0.25)
    const moved = draggedPosition(FROM, delta)
    expect(moved).toEqual({ ...FROM, [axis]: FROM[axis] + 25 })
    expect(draggedPosition(moved, delta.clone().negate())).toEqual(FROM)
    const size = { lengthCm: 100, widthCm: 60, heightCm: 40 }
    const before = boxCenter({ position: FROM, ...size }, W), after = boxCenter({ position: moved, ...size }, W)
    delta.toArray().forEach((value, i) => expect(after[i]! - before[i]!).toBeCloseTo(value, 9))
    const tip = new Vector3(0, 1, 0).applyEuler(new Euler(...axisRotation(axis)))
    tip.toArray().forEach((value, i) => expect(value).toBeCloseTo(AXIS_DIRECTION[axis][i]!, 9))
  })

  test('lưới sàn đếm từ vách trái, cùng gốc với số đo của kiện', () => {
    const points = floorGridPoints(VEHICLE)
    const lines = Array.from({ length: points.length / 6 }, (_, i) => points.slice(i * 6, i * 6 + 6))
    const along = lines.filter((line) => line[0] === 0 && line[3]! > 7 && line[2] === line[5]).map((line) => Number(line[2]!.toFixed(4)))
    expect(along).toEqual([2.35, 1.85, 1.35, 0.85, 0.35])
  })
})

describe('chi tiết lệch một bên của xe', () => {
  /** Số đỉnh trên sàn (bỏ gầm xe) và trong một phần tư bề rộng quanh vách y của lòng thùng. */
  const countNear = (positions: ArrayLike<number>, y: number, widthCm: number) => {
    const wall = sceneZ(y, widthCm)
    return Array.from({ length: positions.length / 3 }, (_, i) => i)
      .filter((i) => positions[i * 3 + 1]! > 0 && Math.abs(positions[i * 3 + 2]! - wall) < widthCm / 400).length
  }

  test('cửa hông thùng kín nằm trên vách phải (y = W)', () => {
    const colors = { floor: [0.5, 0.4, 0.3], wall: [0.8, 0.8, 0.8], trim: [0.3, 0.3, 0.3], tarp: [0, 0.4, 0.5], insulated: [1, 1, 0], metal: [0.9, 0, 0.6] } as const
    const shell = truckBodyShell('TRUCK_BOX', { length: 7.2, width: W / 100, height: 2.4 }, colors, true)
    const hardware = (y: number) => Array.from({ length: shell.positions.length / 3 }, (_, i) => i)
      .filter((i) => Math.abs(shell.positions[i * 3 + 2]! - sceneZ(y, W)) < 1e-4 && Math.abs(shell.colors[i * 3]! - 0.9) < 1e-4).length
    expect(hardware(W)).toBeGreaterThan(0)
    expect(hardware(0)).toBe(0)
  })

  test.each(['VAN_MID', 'VAN_LARGE'] as const)('cửa lùa %s nằm trên vách phải (y = W)', (style) => {
    const van = { innerLengthCm: 300, innerWidthCm: 160, innerHeightCm: 135, maxPayloadKg: 900 }
    const surface = vanSurface(truckLayout(van, style).van!, 1.6, 1.35)
    const positions = vanRibs(surface, 3, sceneMaterials(), true).getAttribute('position').array
    expect(countNear(positions, 160, 160)).toBeGreaterThan(countNear(positions, 0, 160))
  })

  test('ống xả của xe tải nằm phía vách trái (y = 0)', () => {
    const vehicle = twoCartonRequest().vehicle
    const z = truckLayout(vehicle).exhaust[2]
    expect(Math.abs(z - sceneZ(0, vehicle.innerWidthCm))).toBeLessThan(Math.abs(z - sceneZ(vehicle.innerWidthCm, vehicle.innerWidthCm)))
  })
})

describe('ba hình SVG khớp khung 3D', () => {
  const request = twoCartonRequest()
  const placementAt = (index: number, yCm: number, xCm: number): PackagePlacement => ({ ...twoCartonResult().placements[index]!, xCm, yCm })
  const cornersOf = (p: PackagePlacement) =>
    boxCorners({ position: at(p.xCm, p.yCm, p.zCm), lengthCm: p.placedLengthCm, widthCm: p.placedWidthCm, heightCm: p.placedHeightCm }, request.vehicle.innerWidthCm)
  /** Hai kiện cùng quãng dài: một sát vách trái, một sát vách phải của thùng rộng 240 cm. */
  const LEFT = placementAt(0, 0, 120), RIGHT = placementAt(1, 180, 120)

  test('ảnh thu nhỏ của kho mẫu và của máy chủ đặt khối đúng chỗ trong scene', () => {
    const [left, right] = revisionThumbnail(request, [LEFT, RIGHT]).boxes
    expect([left!.y, right!.y]).toEqual([1.8, 0])
    expect([left!.y, right!.y]).toEqual([LEFT, RIGHT].map((p) => Number(cornersOf(p)[0][2].toFixed(6))))
    const server = serverPlanThumbnail({
      placements: [LEFT, RIGHT].map((p) => ({ x: p.xCm, y: p.yCm, z: p.zCm, lengthCm: p.placedLengthCm, widthCm: p.placedWidthCm, heightCm: p.placedHeightCm, stopSequence: 1 })),
    } as unknown as LoadPlan, request.vehicle)
    expect(server!.boxes.map((box) => box.y)).toEqual([1.8, 0])
  })

  test('kiện sát vách trái nằm bên trái cả trên ảnh thu nhỏ lẫn ở Góc chéo', () => {
    const project = createProjector(100)
    const across = (box: { x: number; y: number }) => Number(project(box.x, box.y, 0).split(',')[0])
    const [left, right] = revisionThumbnail(request, [LEFT, RIGHT]).boxes
    expect(across(left!)).toBeLessThan(across(right!))
    expect(onScreen('goc-cheo', at(360, 0, 0)).x).toBeLessThan(onScreen('goc-cheo', at(360, W, 0)).x)
  })

  test('quá trần thì giữ khối phía người nhìn của Góc chéo', () => {
    const eye = new Vector3(...PRESET_POSITIONS['goc-cheo']).add(new Vector3(...containerCenter(request.vehicle)))
    const distance = (p: PackagePlacement) => new Vector3(...cornersOf(p)[1]).distanceTo(eye)
    expect(distance(LEFT)).toBeLessThan(distance(RIGHT))
    expect(revisionThumbnail(request, [RIGHT, LEFT], 1).boxes.map((box) => box.y)).toEqual([1.8])
  })

  test('hình nhìn từ trên của Đội xe: đầu xe quay sang trái nên vách trái là mép dưới', () => {
    const arch = (yCm: number) => ({ id: `arch-${yCm}`, type: 'WHEEL_ARCH' as const, xCm: 420, yCm, zCm: 0, lengthCm: 110, widthCm: 25, heightCm: 30, loadBearing: false })
    const view = topViewOf({ ...VEHICLE, obstacles: [arch(0), arch(210)] }, 1)
    expect(view.obstacles.map((obstacle) => obstacle.y)).toEqual([210, 0])
    expect(onScreen('tren', at(480, 0, 0)).y).toBeLessThan(onScreen('tren', at(480, W, 0)).y)
  })
})

describe('chỉ scene/units.ts đổi trục', () => {
  const SOURCES = import.meta.glob<string>(['/src/features/viewer3d/**/*.{ts,tsx}', '/src/embed/**/*.{ts,tsx}'], { query: '?raw', import: 'default', eager: true })
  /** Cách viết tự ghép y (cm) với tỉ lệ scene, hay tự đọc trục z của scene thành cm: bỏ qua bề rộng thùng nên soi gương. */
  const RULES = [
    /toScene\((?:[^()]|\([^()]*\))*(?:\.y|\byCm)\b/,
    /(?:\.y|\byCm)\b[^,;\]=]*\*\s*SCENE_SCALE/,
    /fromScene\([^()]*\.z\b/,
    /\.z\s*\/\s*SCENE_SCALE/,
    /(?:\.y|\byCm)\b[^,;\]=]*(?:\/\s*100\b|\*\s*0?\.01\b)/,
    /\[[^[\],]*\.x\b[^[\],]*,[^[\],]*\.z\b[^[\],]*,[^[\],]*\.y\b[^[\],]*\]/,
  ]
  const violations = (code: string) => code.split('\n').filter((line) => !/^\s*(?:\/\/|\/?\*)/.test(line) && RULES.some((rule) => rule.test(line)))

  test('bắt được những cách tự đổi trục từng có trong mã', () => {
    const old = [
      'const at = [toScene(mass.position.x), toScene(mass.position.z), toScene(mass.position.y)] as const',
      'const y = target.position.z * SCENE_SCALE + 0.008, z = (target.position.y + target.widthCm / 2) * SCENE_SCALE',
      'const gx = toScene(center.x), gy = toScene(center.z), gz = toScene(center.y)',
      'const point = (p: PositionCm): Vec3 => [p.x * SCENE_SCALE, p.z * SCENE_SCALE, p.y * SCENE_SCALE]',
      'p.position.y * SCENE_SCALE - HULL_PADDING,',
      '(p.position.y + p.widthCm) * SCENE_SCALE + HULL_PADDING,',
      'y: roundCm(placement.position.y + fromScene(delta.z)),',
      'mesh.position.set(...[p.x, p.z, p.y])',
    ]
    expect(old.filter((line) => violations(line).length === 0)).toEqual([])
  })

  test('không tệp nào khác của khung 3D và bản nhúng tự ghép y với tỉ lệ', () => {
    const files = Object.entries(SOURCES).filter(([path]) => !path.endsWith('/scene/units.ts') && !/\.test\.tsx?$/.test(path))
    expect(files.length).toBeGreaterThan(150)
    expect(files.flatMap(([path, code]) => violations(code).map((line) => `${path}: ${line.trim()}`))).toEqual([])
  })
})
