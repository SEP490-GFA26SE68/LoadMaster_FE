import type { BufferGeometry } from 'three'
import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { addGlassFrames, vanGlass } from '@/features/viewer3d/scene/van-glass'
import { addInterior } from '@/features/viewer3d/scene/van-interior'
import { mergedFlat } from '@/features/viewer3d/scene/van-mesh'
import { flankGuide, screenArea, sideWindows } from '@/features/viewer3d/scene/van-openings'
import { vanSkin } from '@/features/viewer3d/scene/van-skin'
import { vanSurface, type VanSurface } from '@/features/viewer3d/scene/van-surface'
import { distanceTo, eachTriangle, layoutOf, trianglesOf, VANS } from './vehicle-fixtures'

const m = sceneMaterials(true)
const vans = VANS.map((van) => {
  const { innerLengthCm, innerWidthCm, innerHeightCm } = van.vehicle
  return { name: van.name, length: innerLengthCm / 100, surface: vanSurface(layoutOf(van).van!, innerWidthCm / 100, innerHeightCm / 100) }
})
const built = (add: (parts: BufferGeometry[]) => void) => { const parts: BufferGeometry[] = []; add(parts); return mergedFlat(parts) }

/** Điểm nằm trong đa giác lồi ngược chiều kim đồng hồ, cách mọi cạnh ít nhất `by`. */
const inside = (corners: readonly (readonly [number, number])[], [x, y]: readonly [number, number], by: number) => corners.every(([ax, ay], i) => {
  const [bx, by2] = corners[(i + 1) % corners.length]!
  return ((bx - ax) * (y - ay) - (by2 - ay) * (x - ax)) / Math.hypot(bx - ax, by2 - ay) > by
})
/** Số tam giác vỏ sơn che ô kính gió và cửa sổ hông. */
function covering(skin: BufferGeometry, surface: VanSurface) {
  const screen = screenArea(surface), windows = sideWindows(surface), centre = new Vector3()
  let front = 0, sides = 0
  eachTriangle(skin, (triangle) => {
    if (triangle.getArea() < 1e-9) return
    const { x, y, z } = triangle.getMidpoint(centre)
    const sigma = (z - surface.width / 2) / surface.halfWidth(x, y)
    const nose = x < surface.nose(y, 1)[0] + 0.01
    if (nose && y > screen.low + 0.03 && y < screen.high - 0.03 && Math.abs(sigma) < screen.sigma(y) - 0.04) front++
    if (!nose && Math.abs(sigma) > 0.97 && windows.some((w) => inside(w.corners, [x, y], 0.03))) sides++
  })
  return { front, sides }
}

describe('ô kính của van', () => {
  it.each(vans)('$name: vỏ sơn để trống kính gió và cửa sổ hông, bản gọn thì kín', ({ surface, length }) => {
    expect(sideWindows(surface).length).toBeGreaterThan(0)
    expect(covering(vanSkin(surface, length, m, true), surface)).toEqual({ front: 0, sides: 0 })
    const simple = covering(vanSkin(surface, length, m, false), surface)
    expect(simple.front).toBeGreaterThan(0)
    expect(simple.sides).toBeGreaterThan(0)
  })

  it.each(vans)('$name: vỏ sơn không quá 6.500 tam giác, bản gọn 1.300', ({ surface, length }) => {
    expect(trianglesOf(vanSkin(surface, length, m, true))).toBeLessThanOrEqual(6500)
    expect(trianglesOf(vanSkin(surface, length, m, false))).toBeLessThanOrEqual(1300)
  })

  it.each(vans)('$name: viền đen che hết mép ô, kính không quá 1.500 tam giác', ({ surface }) => {
    const frames = built((parts) => addGlassFrames(parts, surface, m))
    const { low, high, sigma } = screenArea(surface)
    const edges = [low, (low + high) / 2, high].flatMap((y) => [-1, 1].map((side) => surface.frontPoint(y, side * sigma(y))))
    for (const { corners } of sideWindows(surface)) {
      corners.forEach(([x, y], i) => {
        const [x1, y1] = corners[(i + 1) % corners.length]!
        edges.push(surface.sidePoint((x + x1) / 2, (y + y1) / 2, 1), surface.sidePoint((x + x1) / 2, (y + y1) / 2, -1))
      })
    }
    for (const point of edges) expect(distanceTo(frames, point), point.map((v) => v.toFixed(2)).join()).toBeLessThan(0.012)
    expect(trianglesOf(vanGlass(surface, m, true))).toBeLessThanOrEqual(1500)
    expect(trianglesOf(frames)).toBeLessThanOrEqual(1400)
  })

  it.each(vans)('$name: cột lưới không cắt nhau ở mọi độ cao, vỏ không có tam giác rỗng', ({ surface, length }) => {
    const guide = flankGuide(surface, true)
    for (let y = 0; y <= surface.shape.roofY; y += 0.02) {
      const xs = guide.at(y)
      xs.slice(1).forEach((x, i) => expect(x - xs[i]!, `y ${y.toFixed(2)} cột ${i}`).toBeGreaterThan(0.002))
    }
    const empty: string[] = []
    eachTriangle(vanSkin(surface, length, m, true), (triangle, i) => { if (triangle.getArea() < 1e-8) empty.push(`${i} ${triangle.a.toArray()}`) })
    expect(empty.slice(0, 3)).toEqual([])
  })

  it('mỗi kiểu van một bộ cửa sổ: một ô gần vuông, tam giác nhỏ phía trước, hai ô dài', () => {
    const count = (name: string) => sideWindows(vans.find((v) => v.name === name)!.surface)
    expect(count('van flat')).toHaveLength(1)
    expect(count('van hood')).toHaveLength(2)
    expect(count('van mid')).toHaveLength(2)
    const area = (corners: readonly (readonly [number, number])[]) => Math.abs(corners.reduce((sum, [x, y], i) => {
      const [x1, y1] = corners[(i + 1) % corners.length]!
      return sum + x * y1 - x1 * y
    }, 0)) / 2
    const [quarter, main] = count('van hood')
    expect(area(quarter!.corners)).toBeLessThan(area(main!.corners) * 0.7)
  })
})

describe('trong cabin van', () => {
  it.each(vans)('$name: ghế, vô lăng, bảng điều khiển nằm gọn trong vỏ, trước lòng thùng; vô lăng bên trái xe', ({ surface }) => {
    const cabin = built((parts) => addInterior(parts, surface, m))
    const at = cabin.getAttribute('position')
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
      expect(x).toBeLessThan(0)
      expect(y).toBeLessThan(surface.shape.roofY)
      expect(Math.abs(z - surface.width / 2)).toBeLessThan(surface.halfWidth(x, y) + 1e-6)
    }
    expect(trianglesOf(cabin)).toBeLessThanOrEqual(900)
    // Thấy qua cửa sổ: có ghế cao hơn mép dưới cửa sổ, cả hai bên giữa xe
    const sill = sideWindows(surface)[0]!.corners[0]![1]
    const seats = Array.from({ length: at.count }, (_, i) => i).filter((i) => at.getY(i) > sill + 0.2 && at.getX(i) > -1.3 && at.getX(i) < -0.15
      && Math.abs(at.getZ(i) - surface.width / 2) > 0.15 && Math.abs(at.getZ(i) - surface.width / 2) < surface.width * 0.4)
    expect(seats.some((i) => at.getZ(i) > surface.width / 2)).toBe(true)
    expect(seats.some((i) => at.getZ(i) < surface.width / 2)).toBe(true)
  })

  it.each(vans)('$name: mặt trong của hông, nóc và vách sau ghế quay vào khoang lái (kính là mặt đơn, nhìn từ ngoài vào phải thấy chúng)', ({ surface }) => {
    const middle = new Vector3(), normal = new Vector3()
    const seen = { flank: 0, roof: 0, bulkhead: 0 }
    eachTriangle(built((parts) => addInterior(parts, surface, m)), (triangle) => {
      triangle.getMidpoint(middle)
      triangle.getNormal(normal)
      const side = middle.z - surface.width / 2
      if (Math.max(...[triangle.a, triangle.b, triangle.c].map(({ x }) => Math.abs(x + 0.02))) < 1e-4) {
        seen.bulkhead++
        expect(normal.x).toBeLessThan(-0.9)
      } else if (middle.y > surface.shape.roofY - 0.06) {
        seen.roof++
        expect(normal.y).toBeLessThan(0)
      } else if (Math.abs(side) > surface.halfWidth(middle.x, middle.y) - 0.035) {
        seen.flank++
        expect(normal.z * Math.sign(side)).toBeLessThan(0)
      }
    })
    expect(Math.min(seen.flank, seen.roof, seen.bulkhead)).toBeGreaterThan(0)
  })
})
