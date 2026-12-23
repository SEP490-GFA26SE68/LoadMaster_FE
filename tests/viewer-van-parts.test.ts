import type { BufferGeometry } from 'three'
import { describe, expect, it } from 'vitest'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { addFace, grilleArea } from '@/features/viewer3d/scene/van-face'
import { headlampArea } from '@/features/viewer3d/scene/van-lamps'
import { VAN_LOOKS } from '@/features/viewer3d/scene/van-looks'
import { mergedFlat } from '@/features/viewer3d/scene/van-mesh'
import { mirrorSpot } from '@/features/viewer3d/scene/van-mirror'
import { addSides } from '@/features/viewer3d/scene/van-side'
import { vanSurface, type VanSurface } from '@/features/viewer3d/scene/van-surface'
import { trianglesOf, VANS, layoutOf } from './vehicle-fixtures'

const m = sceneMaterials(true)
const surfaces = VANS.map((van) => {
  const { innerLengthCm, innerWidthCm, innerHeightCm } = van.vehicle
  return { name: van.name, length: innerLengthCm / 100, surface: vanSurface(layoutOf(van).van!, innerWidthCm / 100, innerHeightCm / 100) }
})
const of = (name: string) => surfaces.find((s) => s.name === name)!.surface
const built = (add: (parts: BufferGeometry[]) => void) => { const parts: BufferGeometry[] = []; add(parts); return mergedFlat(parts) }

describe('mặt trước của van', () => {
  it.each(surfaces)('$name: lưới tản nhiệt nằm giữa hai đèn pha hoặc dưới đèn, không chạm đèn', ({ surface }) => {
    const grille = grilleArea(surface), lamps = headlampArea(surface), half = surface.width / 2
    expect(grille.top - grille.bottom).toBeGreaterThan(0.03)
    expect(grille.bottom).toBeGreaterThan(surface.shape.sillY)
    expect(grille.top).toBeLessThan(surface.profile.hoodEdge)
    const below = grille.top <= lamps.bottom
    if (!below) expect(Math.max(grille.low, grille.high)).toBeLessThan(lamps.inner * half - 0.01)
  })

  it('bốn kiểu bốn mặt: khe mảnh, lưới nhỏ một nan, lưới thấp trong cản, miệng lưới lớn', () => {
    const [flat, hood, mid, large] = ['van flat', 'van hood', 'van mid', 'van large'].map((name) => ({ ...grilleArea(of(name)), surface: of(name) }))
    const tall = (g: { top: number; bottom: number }) => g.top - g.bottom
    expect(tall(large!)).toBeGreaterThan(2 * tall(flat!))
    expect(tall(large!)).toBeGreaterThan(1.5 * tall(mid!))
    expect(mid!.top).toBeLessThan(mid!.surface.profile.bumperTop)
    for (const g of [flat!, hood!, large!]) expect(g.bottom).toBeGreaterThan(g.surface.profile.bumperTop)
    expect(mid!.high / mid!.surface.width).toBeGreaterThan(1.5 * (hood!.high / hood!.surface.width))
  })

  it.each(surfaces)('$name: mặt mũi cân hai bên, trước vách trước, bản gọn ít tam giác', ({ surface }) => {
    for (const detail of [true, false]) {
      const face = built((parts) => addFace(parts, surface, m, detail))
      face.computeBoundingBox()
      const { min, max } = face.boundingBox!
      expect(min.z + max.z).toBeCloseTo(surface.width, 2)
      expect(max.x).toBeLessThan(0)
      expect(trianglesOf(face)).toBeLessThan(detail ? 3_200 : 420)
    }
  })
})

describe('gương van', () => {
  it.each(surfaces)('$name: hai gương đối xứng, ngoài hông xe, không vươn quá 1,2 m trước vách trước', ({ surface }) => {
    const [near, far] = [mirrorSpot(surface, -1), mirrorSpot(surface, 1)]
    expect(near.center[2] + far.center[2]).toBeCloseTo(surface.width, 6)
    expect(near.center[0]).toBeCloseTo(far.center[0], 6)
    const [tall, wide, deep] = near.size
    expect(near.center[0] - deep / 2).toBeGreaterThanOrEqual(-1.2 - 1e-9)
    const body = surface.sidePoint(near.center[0], near.center[1], -1, 0)[2]
    expect(near.center[2] + wide / 2).toBeLessThan(body - 0.02)
    expect(near.center[1] - tall / 2).toBeGreaterThan(surface.profile.cowl - 0.1)
  })

  it('to dần từ van mũi phẳng tới van lớn; van lớn hai mặt gương', () => {
    const area = ['van flat', 'van hood', 'van mid', 'van large'].map((name) => { const [h, w] = mirrorSpot(of(name), 1).size; return h * w })
    expect(area).toEqual([...area].sort((a, b) => a - b))
    expect(new Set(area).size).toBe(4)
    expect(VAN_LOOKS.VAN_LARGE.mirror.panes).toBe(2)
  })
})

describe('hông van', () => {
  it.each(surfaces)('$name: khe cửa, tay nắm, gương nằm ngoài lòng thùng', ({ surface, length }) => {
    const side = built((parts) => addSides(parts, surface, length, m))
    const at = side.getAttribute('position')
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
      expect(Number.isFinite(x + y + z)).toBe(true)
      if (x > 1e-4 && x < length - 1e-4 && y > 1e-4 && y < surface.height - 1e-4) expect(z <= 1e-4 || z >= surface.width - 1e-4).toBe(true)
    }
    expect(trianglesOf(side)).toBeLessThan(3_600)
  })
})
