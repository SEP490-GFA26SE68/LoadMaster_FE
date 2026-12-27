import { Box3, Matrix4, Vector3, type BufferGeometry } from 'three'
import { describe, expect, test } from 'vitest'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { truckBodyExterior } from '@/features/viewer3d/scene/truck-body-exterior'
import { truckGhost } from '@/features/viewer3d/scene/truck-ghost'
import type { TruckLayout } from '@/features/viewer3d/scene/truck-layout'
import { vehicleAnchors } from '@/features/viewer3d/scene/vehicle-anchors'
import { bodyMaterials, paintedMaterials } from '@/features/viewer3d/scene/vehicle-paint'
import { rimOf, wheelMatrix } from '@/features/viewer3d/scene/vehicle-wheel'
import type { VanBodyStyle, VehicleBodyStyle } from '@/types/vehicle-body-style'
import { COOLING, SAMPLES, eachTriangle, layoutOf, sample, trianglesOf } from './vehicle-fixtures'
import { vehicleParts, type VehiclePart } from './vehicle-parts'

/** Tám kiểu thân, mỗi kiểu ba cỡ: nhỏ nhất người ta khai, thường gặp, lớn nhất. */
const trucks = (style: VehicleBodyStyle, extra = {}) => [
  sample(`${style} small`, style, 210, 145, 130, 900, extra), sample(`${style} light`, style, 430, 190, 190, 1900, extra),
  sample(`${style} medium`, style, 600, 220, 210, 6000, extra), sample(`${style} heavy`, style, 760, 235, 235, 9000, extra),
  sample(`${style} tandem`, style, 960, 240, 250, 15000, extra),
]
const CASES = [
  sample('flat S', 'VAN_MINI_FLAT', 140, 110, 100, 400), sample('flat M', 'VAN_MINI_FLAT', 170, 127, 119, 500), sample('flat L', 'VAN_MINI_FLAT', 205, 140, 135, 750),
  sample('hood S', 'VAN_MINI_HOOD', 190, 125, 115, 600), sample('hood M', 'VAN_MINI_HOOD', 233, 150, 134, 945), sample('hood L', 'VAN_MINI_HOOD', 270, 160, 145, 1100),
  sample('mid S', 'VAN_MID', 230, 150, 125, 800), sample('mid M', 'VAN_MID', 253, 176, 134, 1000), sample('mid L', 'VAN_MID', 320, 185, 160, 1400),
  sample('large S', 'VAN_LARGE', 280, 165, 150, 900), sample('large M', 'VAN_LARGE', 353, 178, 189, 1200), sample('large L', 'VAN_LARGE', 440, 190, 200, 1700),
  ...trucks('TRUCK_BOX'), ...trucks('TRUCK_CANVAS'), ...trucks('TRUCK_FLATBED'), ...trucks('TRUCK_REEFER', { obstacles: [COOLING] }),
].map((item) => ({ ...item, layout: layoutOf(item) }))

const total = (parts: readonly VehiclePart[]) => parts.reduce((sum, { geometry, count }) => sum + trianglesOf(geometry) * count, 0)

const VAN_CAPS: Record<VanBodyStyle, number> = { VAN_MINI_FLAT: 24_000, VAN_MINI_HOOD: 24_000, VAN_MID: 26_000, VAN_LARGE: 27_000 }
/** Trần của bản đủ: van theo dáng, xe tải theo khung gầm. */
const capOf = ({ van, cabKind }: TruckLayout) =>
  van ? VAN_CAPS[van.style] : { light: 22_000, medium: 24_000, heavy: 27_000, 'heavy-tandem': 30_000 }[cabKind ?? 'light']

describe.each(CASES)('$name', ({ layout, style }) => {
  const full = vehicleParts(layout, true), simple = vehicleParts(layout, false), low = vehicleParts(layout, true, false)

  test('stays inside its triangle budget at every quality', () => {
    expect(total(full)).toBeLessThanOrEqual(capOf(layout))
    // Planner ở bậc low: đầu xe, bánh, gầm bản đủ, thùng xe bản gọn
    expect(total(low)).toBeLessThanOrEqual(27_000)
    expect(total(simple)).toBeLessThanOrEqual(4_500)
  })

  test('nothing but cargo is drawn inside the bay', () => {
    const { length: L, width: W, height: H } = layout.box
    // Lớp lót (sàn, vách) nằm đúng trên mặt lòng thùng: chỉ cho lấn 0,1 mm
    const bay = new Box3(new Vector3(1e-4, 1e-4, 1e-4), new Vector3(L - 1e-4, H - 1e-4, W - 1e-4))
    const hits = (geometry: BufferGeometry, matrix?: Matrix4) => {
      let count = 0
      const reach = new Box3()
      eachTriangle(geometry, (triangle) => {
        if (matrix) { triangle.a.applyMatrix4(matrix); triangle.b.applyMatrix4(matrix); triangle.c.applyMatrix4(matrix) }
        reach.setFromPoints([triangle.a, triangle.b, triangle.c])
        if (reach.intersectsBox(bay) && bay.intersectsTriangle(triangle)) count++
      })
      return count
    }
    for (const { name, geometry, hinged } of [...full, ...simple]) {
      if (hinged || name === 'wheels') continue
      expect(hits(geometry), name).toBe(0)
    }
    const wheel = full.find(({ name }) => name === 'wheels')!.geometry
    for (const at of layout.wheels) expect(hits(wheel, wheelMatrix(new Matrix4(), at, layout)), 'wheel').toBe(0)
  })

  test('every number is finite, normals are unit length and no triangle is collapsed', () => {
    const problems = [...full.map((part) => ({ ...part, tier: 'full' })), ...simple.map((part) => ({ ...part, tier: 'simple' }))]
      .flatMap(({ name, tier, geometry }) => {
        const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal')
        let broken = 0, crooked = 0, collapsed = 0
        for (let i = 0; i < position.count; i++) {
          if (!Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i))) broken++
          if (Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) > 2e-3) crooked++
        }
        eachTriangle(geometry, (triangle) => { if (triangle.getArea() < 1e-9) collapsed++ })
        return broken + crooked + collapsed > 0 ? [`${tier} ${name}: ${broken} NaN, ${crooked} normals, ${collapsed} collapsed`] : []
      })
    expect(problems).toEqual([])
  })

  test('wheels, exhaust and lamps are where the scene can use them', () => {
    const anchors = vehicleAnchors(layout)
    const lamps = [...anchors.headlamps, ...anchors.tailLamps, ...anchors.brakeLamps, ...anchors.indicators, ...anchors.reverseLamps]
    for (const { center, width, height } of lamps) {
      expect(center.every(Number.isFinite)).toBe(true)
      expect(center[1]).toBeGreaterThan(layout.groundY)
      expect(width * height).toBeGreaterThan(0)
    }
    expect(anchors.exhaustTip[1]).toBeGreaterThan(layout.groundY)
    expect(anchors.steerWheels).toHaveLength(2)
    expect(layout.wheels.every(({ x }) => layout.axles.some((axle) => axle.x === x))).toBe(true)
    // Máy lạnh chỉ có khi xe khai vật cản COOLING_UNIT
    expect(anchors.fans.length > 0).toBe(style === 'TRUCK_REEFER')
    expect(vehicleAnchors(layoutOf({ name: '', style, vehicle: { innerLengthCm: 400, innerWidthCm: 180, innerHeightCm: 180, maxPayloadKg: 1500 } })).fans).toHaveLength(0)
  })
})

/** Mười thứ nhìn thấy được làm nên nhận dạng một xe — đo trên hình thật, không đọc tên kiểu. */
function look(layout: TruckLayout) {
  const scene = sceneMaterials(), cab = paintedMaterials(scene, layout)
  const { headlamps } = vehicleAnchors(layout)
  const box = layout.box
  const outer = layout.van ? cab : bodyMaterials(scene, layout.body ?? 'TRUCK_BOX')
  const parts = vehicleParts(layout, true)
  const ghost = layout.van ? [{ tone: 'glazed', geometry: parts.find(({ name }) => name === 'ghost')!.geometry }] : truckGhost(layout.body!, box, true)
  const cm = (value: number) => Math.round(value * 20) * 5
  return {
    paint: layout.van ? cab.vanPaint : cab.cab,
    under: outer.skirt,
    skin: ghost.map(({ tone }) => tone).join(),
    cover: cm(Math.max(...ghost.map(({ geometry }) => { geometry.computeBoundingBox(); return geometry.boundingBox!.max.y })) / box.height),
    frame: layout.van ? layout.van.style : truckBodyExterior(layout.body!, box, true).length,
    rear: parts.filter(({ hinged }) => hinged).map(({ name, geometry }) => `${name}${trianglesOf(geometry)}`).join(),
    rim: JSON.stringify(rimOf(layout)),
    wheel: cm(layout.wheelRadius),
    nose: cm(-layout.footprint.x[0]),
    lamp: `${cm(headlamps[0].center[1] - layout.groundY)}/${headlamps[0].width.toFixed(2)}x${headlamps[0].height.toFixed(2)}`,
  }
}

describe('telling vehicles apart', () => {
  const looks = SAMPLES.map((item) => ({ name: item.name, look: look(layoutOf(item)) }))
  const pairs = looks.flatMap((a, i) => looks.slice(i + 1).map((b) => ({ a, b, name: `${a.name} — ${b.name}` })))

  test.each(pairs)('$name differ in at least four visible ways', ({ a, b }) => {
    const keys = Object.keys(a.look) as (keyof ReturnType<typeof look>)[]
    expect(keys.filter((key) => a.look[key] !== b.look[key]).length).toBeGreaterThanOrEqual(4)
  })
})
