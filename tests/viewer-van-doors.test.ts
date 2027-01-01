import { describe, expect, it } from 'vitest'
import { Color, type BufferGeometry } from 'three'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'
import { vanLiftgate, vanSwingLeaf } from '@/features/viewer3d/scene/van-doors'
import { VAN_LOOKS } from '@/features/viewer3d/scene/van-looks'
import { vehicleWheel } from '@/features/viewer3d/scene/vehicle-wheel'
import { VAN_BODY_STYLES } from '@/types/vehicle-body-style'

const materials = sceneMaterials()
const MID = VAN_LOOKS.VAN_MID.rear, LARGE = VAN_LOOKS.VAN_LARGE.rear
const DOORS = [
  { width: 1.76, height: 1.34, jamb: 0 },
  { width: 1.5, height: 1.2, jamb: 0.13 },
  { width: 1, height: 0.8, jamb: 0 },
] as const

const triangles = (geometry: BufferGeometry) => (geometry.index?.count ?? geometry.getAttribute('position').count) / 3
function bounds(geometry: BufferGeometry) {
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox!
  return { min, max }
}
/** Tổng diện tích các mặt theo dấu của thành phần x của pháp tuyến hình học. */
function areaFacingX(geometry: BufferGeometry) {
  const { array } = (geometry.index ? geometry.toNonIndexed() : geometry).getAttribute('position')
  let plus = 0, minus = 0
  for (let i = 0; i < array.length; i += 9) {
    const u = [array[i + 3]! - array[i]!, array[i + 4]! - array[i + 1]!, array[i + 5]! - array[i + 2]!] as const
    const v = [array[i + 6]! - array[i]!, array[i + 7]! - array[i + 1]!, array[i + 8]! - array[i + 2]!] as const
    const nx = u[1] * v[2] - u[2] * v[1]
    if (nx > 0) plus += nx / 2
    else minus -= nx / 2
  }
  return { plus, minus }
}
const shaded = (geometry: BufferGeometry) => {
  const { count } = geometry.getAttribute('position')
  expect(count).toBeGreaterThan(0)
  expect(geometry.getAttribute('color').count).toBe(count)
  expect(geometry.getAttribute('normal').count).toBe(count)
}

describe.each(DOORS)('van rear doors %j', (door) => {
  it('hangs the liftgate from its hinge, filling the opening and never reaching into the cargo box', () => {
    const geometry = vanLiftgate(door, MID, materials, true)
    shaded(geometry)
    const { min, max } = bounds(geometry)
    expect(min.x).toBeGreaterThanOrEqual(-1e-6)
    expect(min.y).toBeCloseTo(-door.height, 5)
    expect(max.y).toBeLessThanOrEqual(1e-6)
    expect(min.z).toBeCloseTo(door.jamb, 5)
    expect(max.z).toBeCloseTo(door.jamb + door.width, 5)
    expect(areaFacingX(geometry).plus).toBeGreaterThan(door.width * door.height)
  })

  it('keeps the open liftgate see-through from below: only its rim faces the cargo', () => {
    const { minus } = areaFacingX(vanLiftgate(door, MID, materials, true))
    expect(minus).toBeLessThan(door.width * door.height * 0.5)
  })

  it.each([1, -1] as const)('builds a closed swing leaf on side %i inside its own half of the opening', (side) => {
    const geometry = vanSwingLeaf(door, LARGE, side, materials, true)
    shaded(geometry)
    const { min, max } = bounds(geometry)
    const [z0, z1] = side > 0 ? [0, door.width / 2] : [-door.width / 2, 0]
    expect(min.x).toBeGreaterThanOrEqual(-1e-6)
    expect(min.y).toBeGreaterThanOrEqual(-1e-6)
    expect(max.y).toBeLessThanOrEqual(door.height + 1e-6)
    expect(min.z).toBeGreaterThanOrEqual(z0 - 1e-6)
    expect(max.z).toBeLessThanOrEqual(z1 + 1e-6)
    const { plus, minus } = areaFacingX(geometry)
    const leaf = (door.width / 2) * door.height
    expect(plus).toBeGreaterThan(leaf * 0.9)
    expect(minus).toBeGreaterThan(leaf * 0.9)
  })

  it('draws the low tier with less than half the triangles', () => {
    expect(triangles(vanLiftgate(door, MID, materials, false))).toBeLessThan(triangles(vanLiftgate(door, MID, materials, true)) / 2)
    expect(triangles(vanSwingLeaf(door, LARGE, 1, materials, false))).toBeLessThan(triangles(vanSwingLeaf(door, LARGE, 1, materials, true)) / 2)
  })
})

describe('cửa sau riêng từng kiểu van', () => {
  const door = { width: 1.5, height: 1.2, jamb: 0.05 }
  /** Diện tích các mặt mang đúng màu này; `outward` chỉ tính mặt quay ra sau xe. */
  const painted = (geometry: BufferGeometry, hex: string, outward = true) => {
    const { r, g, b } = new Color(hex)
    const p = geometry.getAttribute('position'), c = geometry.getAttribute('color')
    let area = 0
    for (let i = 0; i < p.count; i += 3) {
      if (Math.abs(c.getX(i) - r) + Math.abs(c.getY(i) - g) + Math.abs(c.getZ(i) - b) > 1e-4) continue
      const nx = (p.getY(i + 1) - p.getY(i)) * (p.getZ(i + 2) - p.getZ(i)) - (p.getZ(i + 1) - p.getZ(i)) * (p.getY(i + 2) - p.getY(i))
      if (!outward || nx > 0) area += Math.abs(nx) / 2
    }
    return area
  }
  const gate = (style: 'VAN_MINI_FLAT' | 'VAN_MINI_HOOD' | 'VAN_MID', detail = true) => vanLiftgate(door, VAN_LOOKS[style].rear, materials, detail)

  it('kính sau rộng nhất ở van phẳng, hẹp nhất ở van mũi ngắn', () => {
    const [flat, hood, mid] = (['VAN_MINI_FLAT', 'VAN_MINI_HOOD', 'VAN_MID'] as const)
      .map((style) => painted(gate(style), materials.windshield) / (door.width * door.height))
    expect(flat!).toBeGreaterThan(mid! + 0.05)
    expect(mid!).toBeGreaterThan(hood! + 0.08)
  })

  it('tay nắm: nẹp mạ ở van mũi ngắn, ốp rộng giữa cửa ở van cỡ trung, van phẳng không có cả hai', () => {
    expect(painted(gate('VAN_MINI_HOOD'), materials.metal)).toBeGreaterThan(0.015)
    expect(painted(gate('VAN_MID'), materials.trim)).toBeGreaterThan(0.05)
    expect(painted(gate('VAN_MINI_FLAT'), materials.metal)).toBe(0)
    expect(painted(gate('VAN_MINI_FLAT'), materials.trim)).toBe(0)
  })

  it('chỉ van cỡ trung có gờ hướng gió nhô khỏi mặt cửa ở mép trên', () => {
    const lip = (style: 'VAN_MINI_FLAT' | 'VAN_MINI_HOOD' | 'VAN_MID') => {
      const p = gate(style).getAttribute('position')
      return Math.max(...Array.from({ length: p.count }, (_, i) => i).filter((i) => p.getY(i) > -0.05).map((i) => p.getX(i)))
    }
    expect(lip('VAN_MID')).toBeGreaterThan(0.08)
    expect(Math.max(lip('VAN_MINI_FLAT'), lip('VAN_MINI_HOOD'))).toBeLessThan(0.07)
  })

  it.each([1, -1] as const)('mỗi cánh của van lớn có ba bản lề ở mép ngoài (cánh %i)', (side) => {
    const p = vanSwingLeaf(door, LARGE, side, materials, true).getAttribute('position')
    // Bản lề là phần nhô xa nhất khỏi mặt cửa ở sát mép ngoài
    const ys = Array.from({ length: p.count }, (_, i) => i).filter((i) => Math.abs(p.getZ(i)) < 0.05 && p.getX(i) > 0.045 && p.getX(i) < 0.08)
      .map((i) => p.getY(i)).sort((a, b) => a - b)
    const groups = ys.filter((y, i) => i === 0 || y - ys[i - 1]! > 0.15).length
    expect(groups).toBe(3)
  })

  it('giữ số tam giác nhỏ: cửa hất ≤ 1.100, một cánh ≤ 900', () => {
    for (const style of ['VAN_MINI_FLAT', 'VAN_MINI_HOOD', 'VAN_MID'] as const) expect(triangles(gate(style))).toBeLessThanOrEqual(1100)
    for (const side of [1, -1] as const) expect(triangles(vanSwingLeaf(door, LARGE, side, materials, true))).toBeLessThanOrEqual(900)
  })
})

const VANS = { VAN_MINI_FLAT: [170, 127, 119, 580], VAN_MINI_HOOD: [217, 127, 121, 945], VAN_MID: [253, 176, 134, 1000], VAN_LARGE: [308, 178, 189, 1200] } as const

describe.each(VAN_BODY_STYLES)('wheel of %s', (style) => {
  const [innerLengthCm, innerWidthCm, innerHeightCm, maxPayloadKg] = VANS[style]
  const layout = truckLayout({ innerLengthCm, innerWidthCm, innerHeightCm, maxPayloadKg, obstacles: [] }, style)

  it('is exactly the tyre of the layout, axle along y, with a rim on both faces', () => {
    const geometry = vehicleWheel(layout, materials, 'full')
    shaded(geometry)
    const { min, max } = bounds(geometry)
    expect(max.x).toBeCloseTo(layout.wheelRadius, 2)
    expect(min.x).toBeCloseTo(-layout.wheelRadius, 2)
    expect(max.z).toBeCloseTo(layout.wheelRadius, 2)
    expect(max.y).toBeCloseTo(layout.tireWidth / 2, 3)
    expect(min.y).toBeCloseTo(-layout.tireWidth / 2, 3)
  })

  it('points its tread outwards', () => {
    const geometry = vehicleWheel(layout, materials, 'full')
    const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal')
    for (let i = 0; i < position.count; i++) {
      const r = Math.hypot(position.getX(i), position.getZ(i))
      if (r < layout.wheelRadius * 0.998) continue
      expect((position.getX(i) * normal.getX(i) + position.getZ(i) * normal.getZ(i)) / r).toBeGreaterThan(0)
    }
  })

  it('draws the low tier with less than a third of the triangles', () => {
    expect(triangles(vehicleWheel(layout, materials, 'simple'))).toBeLessThan(triangles(vehicleWheel(layout, materials, 'full')) / 3)
  })
})
