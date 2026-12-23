import type { BufferGeometry } from 'three'
import { describe, expect, test } from 'vitest'
import { addGlazing } from '@/features/viewer3d/scene/cab-glass'
import { cabPen } from '@/features/viewer3d/scene/cab-pen'
import { cabSkin } from '@/features/viewer3d/scene/cab-skin'
import { cabSurface } from '@/features/viewer3d/scene/cab-surface'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { BOX_CABS, pokedThrough } from './cab-fixtures'
import { layoutOf, trianglesOf } from './vehicle-fixtures'

const m = sceneMaterials()

describe.each(BOX_CABS)('$name cab glazing', (item) => {
  const surface = cabSurface(layoutOf(item))
  const parts: BufferGeometry[] = []
  addGlazing(cabPen(parts, surface, true), m)

  // Kính gió ôm quá góc bo: viền cao su phải gãy ở cùng cột với vỏ, không thì sơn khuyết vào viền thành răng cưa
  test('keeps the rubber seal and the wipers in front of the paint all the way round the corner', () => {
    const { hidden, seen } = pokedThrough(parts, [cabSkin(surface, m, true)], surface)
    expect(seen).toBeGreaterThan(400)
    expect(hidden).toEqual([])
  })

  test('spends few triangles on them', () => {
    expect(parts.reduce((sum, part) => sum + trianglesOf(part), 0)).toBeLessThanOrEqual(260)
  })
})
