import { Matrix4, Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { truckDetails } from '@/features/viewer3d/scene/truck-geometry'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'
import { vanDetails } from '@/features/viewer3d/scene/van-details'
import { vehicleAnchors, type LampAnchor } from '@/features/viewer3d/scene/vehicle-anchors'
import { paintedMaterials } from '@/features/viewer3d/scene/vehicle-paint'
import { rimOf, vehicleWheel, wheelMatrix } from '@/features/viewer3d/scene/vehicle-wheel'
import { distanceTo, layoutOf, SAMPLES, trianglesOf, TRUCKS, VANS } from './vehicle-fixtures'

const m = sceneMaterials(true)
const truck = (innerLengthCm: number, maxPayloadKg: number) => ({ innerLengthCm, innerWidthCm: 220, innerHeightCm: 210, maxPayloadKg })

describe('cab kind', () => {
  test('payload and axle count pick one of four truck cabs, vans have none', () => {
    expect(truckLayout(truck(430, 5500)).cabKind).toBe('light')
    expect(truckLayout(truck(600, 5501)).cabKind).toBe('medium')
    expect(truckLayout(truck(600, 7499)).cabKind).toBe('medium')
    expect(truckLayout(truck(720, 7500)).cabKind).toBe('heavy')
    expect(truckLayout(truck(960, 15000)).cabKind).toBe('heavy-tandem')
    for (const van of VANS) expect(layoutOf(van).cabKind, van.name).toBeNull()
  })
})

describe('paint', () => {
  test('every kind of vehicle has its own body and trim pair', () => {
    const kinds = [...VANS, ...TRUCKS.slice(0, 4)].map((v) => {
      const { cab, trim } = paintedMaterials(m, layoutOf(v))
      return `${cab} ${trim}`
    })
    expect(new Set(kinds).size).toBe(8)
  })

  test('only the paint changes: wall, floor, lamps and tyres keep the scene colours', () => {
    const { cab: _c, vanPaint: _v, trim: _t, ...rest } = paintedMaterials(m, layoutOf(VANS[3]!))
    expect(m).toMatchObject(rest)
  })
})

describe('wheels', () => {
  test.each(SAMPLES.map((s) => [s.name, s] as const))('%s: one light geometry per rim, tyre exactly on the declared radius', (_name, s) => {
    const layout = layoutOf(s)
    const full = vehicleWheel(layout, m, 'full'), simple = vehicleWheel(layout, m, 'simple')
    expect(trianglesOf(full)).toBeLessThanOrEqual(1200)
    expect(trianglesOf(simple)).toBeLessThanOrEqual(120)
    for (const geometry of [full, simple]) {
      geometry.computeBoundingBox()
      expect(geometry.boundingBox!.max.x).toBeCloseTo(layout.wheelRadius, 2)
      expect(geometry.boundingBox!.max.z).toBeLessThanOrEqual(layout.wheelRadius + 1e-6)
    }
  })

  test('each van style and truck cab kind has its own rim', () => {
    const rims = [...VANS, ...TRUCKS.slice(0, 4)].map((s) => JSON.stringify(rimOf(layoutOf(s))))
    expect(new Set(rims).size).toBe(8)
  })

  test('the hub side faces away from the vehicle on both sides, and driving off rolls both the same way', () => {
    const layout = layoutOf(TRUCKS[0]!)
    for (const wheel of layout.wheels) {
      const outward = Math.sign(wheel.z - layout.box.width / 2)
      const hub = new Vector3(0, 1, 0).transformDirection(wheelMatrix(new Matrix4(), wheel, layout))
      expect(hub.z).toBeCloseTo(outward)
      // Xe đi về phía −x: điểm sau cùng của lốp (x lớn nhất) đi lên
      const still = wheelMatrix(new Matrix4(), wheel, layout), moved = wheelMatrix(new Matrix4(), wheel, layout, 0.1)
      const rear = new Vector3(wheel.x + layout.wheelRadius, layout.wheelY, wheel.z).applyMatrix4(still.clone().invert())
      expect(rear.clone().applyMatrix4(moved).y).toBeGreaterThan(layout.wheelY + 0.05)
    }
  })
})

describe('anchors', () => {
  const symmetric = (lamps: readonly LampAnchor[], width: number) => {
    for (let i = 0; i < lamps.length; i += 2) {
      const [right, left] = [lamps[i]!, lamps[i + 1]!]
      expect(right.center[0]).toBeCloseTo(left.center[0], 6)
      expect(right.center[1]).toBeCloseTo(left.center[1], 6)
      expect(right.center[2] + left.center[2]).toBeCloseTo(width, 6)
      expect(right.center[2]).toBeLessThan(left.center[2])
    }
  }

  test.each(SAMPLES.map((s) => [s.name, s] as const))('%s: every lamp sits on a drawn part, mirrored left and right', (_name, s) => {
    const layout = layoutOf(s), { length, width, height } = layout.box
    const a = vehicleAnchors(layout)
    const drawn = layout.van ? vanDetails(length, width, height, layout, m) : truckDetails(length, width, layout, m)
    for (const lamps of [a.headlamps, a.tailLamps, a.brakeLamps, a.indicators, a.reverseLamps]) {
      symmetric(lamps, width)
      for (const lamp of lamps) {
        expect(distanceTo(drawn, lamp.center)).toBeLessThan(0.03)
        expect(lamp.facing > 0 ? lamp.center[0] > length : lamp.center[0] < 0).toBe(true)
        expect(lamp.width).toBeGreaterThan(0.03)
        expect(lamp.height).toBeGreaterThan(0.02)
      }
    }
    expect(a.indicators).toHaveLength(4)
    expect(a.indicators.map((lamp) => lamp.facing)).toEqual([-1, -1, 1, 1])
    // Bánh lái là đúng hai bánh của cầu trước
    expect(a.steerWheels.map((i) => layout.wheels[i]!.x)).toEqual([layout.axles[0]!.x, layout.axles[0]!.x])
  })

  test('fans exist only with a declared cooling unit, the tarp hem only on the tarp body', () => {
    const reefer = TRUCKS.at(-1)!
    expect(vehicleAnchors(layoutOf(reefer)).fans).toHaveLength(2)
    expect(vehicleAnchors(truckLayout({ ...reefer.vehicle, obstacles: [] }, 'TRUCK_REEFER')).fans).toHaveLength(0)
    for (const s of SAMPLES) expect(vehicleAnchors(layoutOf(s)).tarpHem === null, s.name).toBe(s.style !== 'TRUCK_CANVAS')
  })
})
