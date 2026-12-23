import { PlaneGeometry, type BufferGeometry } from 'three'
import { describe, expect, test } from 'vitest'
import { addBumper, bumperArea } from '@/features/viewer3d/scene/cab-bumper'
import { addCabLamps, cabLampAreas } from '@/features/viewer3d/scene/cab-lamps'
import { cabPen } from '@/features/viewer3d/scene/cab-pen'
import { cabSkin } from '@/features/viewer3d/scene/cab-skin'
import { cabSurface } from '@/features/viewer3d/scene/cab-surface'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { tintGeometry } from '@/features/viewer3d/scene/tint-geometry'
import { BOX_CABS, pokedThrough } from './cab-fixtures'
import { layoutOf, trianglesOf } from './vehicle-fixtures'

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
    const { hidden, seen } = pokedThrough(lamps.filter((lamp) => toneOf(lamp) !== DARK), behind, surface)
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
