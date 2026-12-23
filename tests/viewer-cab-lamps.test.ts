import { PlaneGeometry, Ray, Vector3, type BufferGeometry } from 'three'
import { describe, expect, test } from 'vitest'
import { addBumper, bumperArea } from '@/features/viewer3d/scene/cab-bumper'
import { addCabLamps, cabLampAreas } from '@/features/viewer3d/scene/cab-lamps'
import { cabPen } from '@/features/viewer3d/scene/cab-pen'
import { cabSkin } from '@/features/viewer3d/scene/cab-skin'
import { cabSurface } from '@/features/viewer3d/scene/cab-surface'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { tintGeometry } from '@/features/viewer3d/scene/tint-geometry'
import { BOX_CABS, facts, outwardAt, type Point } from './cab-fixtures'
import { eachTriangle, layoutOf, trianglesOf } from './vehicle-fixtures'

const m = sceneMaterials()
const toneOf = (part: BufferGeometry) => [0, 1, 2].map((axis) => part.getAttribute('color').getComponent(0, axis).toFixed(4)).join()
const DARK = toneOf(tintGeometry(new PlaneGeometry(), m.outline))

/** Khoảng cách từ `p` tới cạnh gần nhất của viền lồi, dương khi nằm trong. */
const insideBy = (outline: readonly (readonly [number, number])[], [px, py]: readonly [number, number]) =>
  Math.min(...outline.map(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length]!
    return ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / (Math.hypot(bx - ax, by - ay) || 1)
  }))

describe.each(BOX_CABS)('$name cab lamps', (item) => {
  const layout = layoutOf(item), surface = cabSurface(layout)
  const bumper = bumperArea(surface, layout), areas = cabLampAreas(surface, layout, bumper)

  test('sets every headlamp in a dark housing, so it reads on white paint too', () => {
    for (const lens of areas.head) {
      for (const point of lens) expect(insideBy(areas.housing, point)).toBeGreaterThan(0.009)
    }
  })

  // Nhìn thẳng vào mặt đèn không được thấy hốc đèn, cản hay sơn lấn ra trước kính: ở góc bo các lớp phải gãy ở cùng một cột
  test.each([true, false])('keeps the glass of every lamp in front of everything behind it (detail %s)', (detail) => {
    const lamps: BufferGeometry[] = [], behind: BufferGeometry[] = [cabSkin(surface, m, detail)]
    addCabLamps(cabPen(lamps, surface, detail), areas, m)
    addBumper(cabPen(behind, surface, detail), bumper, m)
    behind.push(...lamps.filter((part) => toneOf(part) === DARK))
    const covers: [Vector3, Vector3, Vector3][] = []
    for (const part of behind) eachTriangle(part, ({ a, b, c }) => { if (Math.abs(a.x - layout.cab.frontX) < 1.5) covers.push([a.clone(), b.clone(), c.clone()]) })
    let seen = 0
    const hidden: string[] = []
    for (const part of lamps.filter((lamp) => toneOf(lamp) !== DARK)) {
      eachTriangle(part, (triangle) => {
        const { points, normal } = facts(triangle)
        const centre = [0, 1, 2].map((axis) => (points[0]![axis]! + points[1]![axis]! + points[2]![axis]!) / 3) as Point
        const { way } = outwardAt(surface, centre)
        if (normal[0] * way[0] + normal[1] * way[1] + normal[2] * way[2] < 0.6) return // thành quanh mép đèn
        const middles = points.map((p, i) => p.map((value, axis) => (value + points[(i + 1) % 3]![axis]!) / 2) as Point)
        for (const near of [centre, ...[...points, ...middles].map((p) => p.map((value, axis) => value * 0.96 + centre[axis]! * 0.04) as Point)]) {
          seen += 1
          const ray = new Ray(new Vector3(...near), new Vector3(...way).normalize())
          const hit = new Vector3()
          if (covers.some(([a, b, c]) => ray.intersectTriangle(a, b, c, false, hit) !== null && hit.distanceTo(ray.origin) < 0.2)) hidden.push(near.map((value) => value.toFixed(3)).join(' '))
        }
      })
    }
    expect(seen).toBeGreaterThan(40)
    expect(hidden).toEqual([])
  })

  test('spends few triangles on the lamps', () => {
    const count = (detail: boolean) => {
      const parts: BufferGeometry[] = []
      addCabLamps(cabPen(parts, surface, detail), areas, m)
      return parts.reduce((sum, part) => sum + trianglesOf(part), 0)
    }
    expect(count(true)).toBeLessThanOrEqual(520)
    expect(count(false)).toBeLessThanOrEqual(220)
  })
})
