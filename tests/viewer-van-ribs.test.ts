import { Color, Vector3, type BufferGeometry } from 'three'
import { describe, expect, it } from 'vitest'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { slidingDoorOf, vanRibs } from '@/features/viewer3d/scene/van-ribs'
import { vanSurface } from '@/features/viewer3d/scene/van-surface'
import { eachTriangle, layoutOf, trianglesOf, VANS } from './vehicle-fixtures'

const m = sceneMaterials(true)
const vans = VANS.map((van) => {
  const { innerLengthCm, innerWidthCm, innerHeightCm } = van.vehicle
  const surface = vanSurface(layoutOf(van).van!, innerWidthCm / 100, innerHeightCm / 100)
  return { name: van.name, length: innerLengthCm / 100, height: innerHeightCm / 100, surface }
})
type Van = (typeof vans)[number]
const ribsOf = ({ surface, length }: Van, detail = true) => vanRibs(surface, length, m, detail)

/** Diện tích các miếng nhìn từ ngang xe ở một hông, trong khung lòng thùng (x 0 → L, y 0 → H). */
function sideArea(geometry: BufferGeometry, { surface, length, height }: Van, side: 1 | -1, keep: (at: number) => boolean = () => true) {
  const middle = new Vector3(), normal = new Vector3()
  let area = 0
  eachTriangle(geometry, (triangle, i) => {
    triangle.getMidpoint(middle)
    triangle.getNormal(normal)
    if ((middle.z - surface.width / 2) * side < surface.width / 2 || middle.x < 0 || middle.x > length || middle.y < 0 || middle.y > height) return
    if (keep(i * 3)) area += triangle.getArea() * Math.max(0, normal.z * side)
  })
  return area
}

describe('khung nổi của thân van quanh khoang hàng', () => {
  it.each(vans)('$name: nằm ngoài lòng thùng, bám mặt ngoài của thân', (van) => {
    const { surface, length, height } = van
    const at = ribsOf(van).getAttribute('position')
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
      const out = Math.abs(z - surface.width / 2)
      expect([x, y, z].every(Number.isFinite)).toBe(true)
      expect(x).toBeLessThan(length + 0.02)
      if (x > 1e-4 && y > 1e-4 && y < height - 1e-4) expect(out, `${x.toFixed(2)} ${y.toFixed(2)}`).toBeGreaterThanOrEqual(surface.width / 2 - 1e-4)
      if (y < surface.shoulderY) {
        expect(out).toBeGreaterThan(surface.halfWidth(x, y) - 0.001)
        expect(out).toBeLessThan(surface.halfWidth(x, y) + 0.03)
      } else expect(y).toBeLessThan(surface.shape.roofY + 0.03)
    }
  })

  it.each(vans)('$name: mặt quay ra ngoài, không tam giác rỗng', (van) => {
    const middle = new Vector3(), normal = new Vector3()
    eachTriangle(ribsOf(van), (triangle, i) => {
      triangle.getMidpoint(middle)
      triangle.getNormal(normal)
      expect(triangle.getArea(), `tam giác ${i}`).toBeGreaterThan(1e-8)
      // Mặt bên của gân song song trục x hoặc y được phép; không mặt nào quay vào trong
      const out = new Vector3(0, middle.y > van.surface.shoulderY ? 0.5 : 0, Math.sign(middle.z - van.surface.width / 2))
      if (middle.y > van.surface.shape.roofY - 0.02) out.set(0, 1, 0)
      expect(normal.dot(out), `${i}: ${middle.toArray().map((v) => v.toFixed(2)).join()}`).toBeGreaterThan(-0.12)
    })
  })

  it.each(vans)('$name: thấy rõ thân xe mà hàng vẫn đọc được — khung che từ 14 % tới 36 % mặt hông', (van) => {
    for (const side of [1, -1] as const) {
      const share = sideArea(ribsOf(van), van, side) / (van.length * van.height)
      expect(share).toBeGreaterThan(0.14)
      expect(share).toBeLessThan(0.36)
    }
  })

  it('cửa lùa: mũi phẳng có hai bên, các kiểu khác chỉ bên phải xe (z nhỏ); bề rộng theo từng kiểu, gọn trong khoang', () => {
    const dark = new Color(m.outline)
    for (const van of vans) {
      const geometry = ribsOf(van), color = geometry.getAttribute('color')
      const isDark = (i: number) => Math.abs(color.getX(i) - dark.r) + Math.abs(color.getY(i) - dark.g) + Math.abs(color.getZ(i) - dark.b) < 1e-3
      expect(sideArea(geometry, van, -1, isDark)).toBeGreaterThan(0.01)
      if (van.name === 'van flat') expect(sideArea(geometry, van, 1, isDark)).toBeCloseTo(sideArea(geometry, van, -1, isDark), 4)
      else expect(sideArea(geometry, van, 1, isDark)).toBe(0)
      const door = slidingDoorOf(van.surface, van.length)!
      expect(door.from).toBeGreaterThan(0)
      expect(door.to + door.rail).toBeLessThan(van.length)
    }
    const widths = vans.map((van) => { const door = slidingDoorOf(van.surface, van.length)!; return door.to - door.from })
    expect(new Set(widths.map((w) => w.toFixed(2))).size).toBe(4)
    expect(widths).toEqual([...widths].sort((a, b) => a - b))
  })

  it.each(vans)('$name: không quá 1.500 tam giác, bản gọn 420', (van) => {
    expect(trianglesOf(ribsOf(van))).toBeLessThanOrEqual(1500)
    expect(trianglesOf(ribsOf(van, false))).toBeLessThanOrEqual(420)
  })

  it('khoang rất ngắn vẫn dựng được, không có cửa lùa thò ra ngoài', () => {
    for (const van of vans) {
      const door = slidingDoorOf(van.surface, 0.9)
      if (door) expect(door.to + door.rail).toBeLessThan(0.9)
      expect(trianglesOf(vanRibs(van.surface, 0.9, m, true))).toBeGreaterThan(0)
    }
  })
})
