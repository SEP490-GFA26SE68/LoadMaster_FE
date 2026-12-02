import { describe, expect, it } from 'vitest'
import type { BufferGeometry } from 'three'
import { sceneMaterials } from '@/features/viewer3d/scene/materials'
import { vanFrame, vanGhost } from '@/features/viewer3d/scene/van-ghost'
import { vanGlass } from '@/features/viewer3d/scene/van-glass'
import { vanShapeOf } from '@/features/viewer3d/scene/van-shape'
import { vanSkin } from '@/features/viewer3d/scene/van-skin'
import { vanSurface } from '@/features/viewer3d/scene/van-surface'
import { addUnderbody } from '@/features/viewer3d/scene/van-underbody'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'
import { VAN_BODY_STYLES } from '@/types/vehicle-body-style'

const BOXES = [[150, 120, 110], [170, 127, 119], [253, 176, 134], [308, 178, 189], [330, 180, 200], [420, 190, 210], [120, 100, 80]] as const
const CASES = VAN_BODY_STYLES.flatMap((style) => BOXES.map((box) => [style, box] as const))
const materials = sceneMaterials()

function van(style: (typeof VAN_BODY_STYLES)[number], [l, w, h]: readonly [number, number, number]) {
  const shape = vanShapeOf({ innerLengthCm: l, innerWidthCm: w, innerHeightCm: h, maxPayloadKg: 900 }, style)
  const [length, width, height] = [l / 100, w / 100, h / 100]
  return { shape, surface: vanSurface(shape, width, height), length, width, height }
}

const vertices = (geometry: BufferGeometry) => {
  const { array } = geometry.getAttribute('position')
  return Array.from({ length: array.length / 3 }, (_, i) => [array[i * 3]!, array[i * 3 + 1]!, array[i * 3 + 2]!] as const)
}
const triangles = (geometry: BufferGeometry) => (geometry.index?.count ?? geometry.getAttribute('position').count) / 3

/** Vị trí ba đỉnh và pháp tuyến hình học của từng tam giác (hình không chỉ mục). */
function faces(geometry: BufferGeometry) {
  const all = vertices(geometry.index ? geometry.toNonIndexed() : geometry)
  return Array.from({ length: all.length / 3 }, (_, i) => {
    const [a, b, c] = [all[i * 3]!, all[i * 3 + 1]!, all[i * 3 + 2]!]
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const
    return { centre: [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3] as const, n, area: Math.hypot(...n) / 2 }
  })
}

/** Trung điểm của những cạnh chỉ một tam giác dùng: mép hở của lưới. */
function openEdges(geometry: BufferGeometry) {
  const all = vertices(geometry)
  const key = (p: readonly number[]) => p.map((v) => Math.round(v * 2e3)).join(',')
  const edges = new Map<string, { count: number; at: readonly number[] }>()
  for (let i = 0; i < all.length; i += 3) {
    for (const [p, q] of [[all[i]!, all[i + 1]!], [all[i + 1]!, all[i + 2]!], [all[i + 2]!, all[i]!]] as const) {
      const [a, b] = [key(p), key(q)].sort()
      if (a === b) continue
      const found = edges.get(`${a}|${b}`)
      if (found) found.count++
      else edges.set(`${a}|${b}`, { count: 1, at: p.map((v, k) => (v + q[k]!) / 2) })
    }
  }
  return [...edges.values()].filter((edge) => edge.count === 1).map((edge) => edge.at)
}

describe.each(CASES)('van skin of %s %j', (style, box) => {
  const { shape, surface, length, width, height } = van(style, box)
  const parts = {
    skin: vanSkin(surface, length, materials, true),
    frame: vanFrame(surface, length, materials, true),
    glass: vanGlass(surface, materials, true),
  }

  it('keeps every vertex finite, coloured and outside the cargo box', () => {
    for (const [name, geometry] of Object.entries(parts)) {
      const all = vertices(geometry)
      expect(all.length).toBeGreaterThan(0)
      expect(geometry.getAttribute('color').count).toBe(all.length)
      expect(geometry.getAttribute('normal').count).toBe(all.length)
      for (const p of [...all, ...vertices(vanGhost(surface, length, true))]) {
        expect(p.every(Number.isFinite), name).toBe(true)
        const inside = p[0] > 1e-3 && p[0] < length - 1e-3 && p[1] > 1e-3 && p[1] < height - 1e-3 && p[2] > 1e-3 && p[2] < width - 1e-3
        expect(inside, `${name} ${p.join(' ')}`).toBe(false)
      }
    }
  })

  it('closes each wheel well down to the foot of the body', () => {
    for (const x of shape.axles) {
      for (const side of [-1, 1] as const) {
        const z = width / 2 + side * (surface.halfWidth(x, shape.wheelY) - 0.304)
        const wall = vertices(parts.skin).filter(([vx, vy, vz]) => Math.abs(vx - x) < 0.1 && Math.abs(vy - shape.sillY) < 0.02 && Math.abs(vz - z) < 0.01)
        expect(x + shape.archRadius < length ? wall.length : 1).toBeGreaterThan(0)
      }
    }
  })

  it('keeps tank, muffler, pipe and engine out of the wheel wells', () => {
    const layout = truckLayout({ innerLengthCm: box[0], innerWidthCm: box[1], innerHeightCm: box[2], maxPayloadKg: 900 } as never, style)
    const under: BufferGeometry[] = []
    addUnderbody(under, surface, layout, length, materials)
    const loose = under.map(vertices).filter((all) => Math.max(...all.map((p) => p[2])) - Math.min(...all.map((p) => p[2])) < width * 0.8)
    for (const x of shape.axles) {
      const inner = surface.halfWidth(x, shape.wheelY) - 0.3
      for (const all of loose) {
        const [from, to] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))]
        const reach = Math.max(...all.map((p) => Math.abs(p[2] - width / 2)))
        expect(to > x - shape.archRadius && from < x + shape.archRadius && reach > inner, `${from} ${to} ${reach}`).toBe(false)
      }
    }
  })

  it('opens a wheel arch on both sides: no skin outside the wheel inside the arch circle', () => {
    for (const x of shape.axles) {
      const hits = vertices(parts.skin).filter(([vx, vy, vz]) => Math.abs(vz - width / 2) > width / 2 - 0.02
        && Math.hypot(vx - x, vy - shape.wheelY) < shape.archRadius - 2e-3)
      expect(hits).toEqual([])
    }
  })

  it('runs the arch edges straight down below the axle, with the dark well behind them down to the sill', () => {
    const { sillY, wheelY, archRadius: r } = shape
    if (sillY >= wheelY) return
    for (const x of shape.axles.filter((axle) => axle + r < length)) {
      const all = vertices(parts.skin)
      expect(all.filter(([vx, vy, vz]) => vy < wheelY - 1e-3 && Math.abs(vx - x) < r - 2e-3
        && Math.abs(vz - width / 2) > width / 2 - 0.02)).toEqual([])
      for (const end of [-1, 1]) {
        expect(all.some(([vx, vy, vz]) => Math.abs(vx - x - end * r) < 2e-3 && Math.abs(vy - sillY) < 2e-3
          && Math.abs(vz - width / 2) < width / 2 - 0.2)).toBe(true)
      }
    }
  })

  it('closes the front bumper corner: no open edge between the nose and the first panel', () => {
    const { sillY, archRadius: r, axles } = shape
    const open = openEdges(parts.skin).filter(([x, y]) => y > sillY + 2e-3 && y < -2e-3 && x < axles[0]! - r - 2e-3)
    expect(open).toEqual([])
  })

  it('reaches from the nose to the rear and from the sill to the roof', () => {
    const all = vertices(parts.skin)
    const x = all.map((p) => p[0]), y = all.map((p) => p[1])
    expect(Math.min(...x)).toBeLessThan(shape.front + 0.01)
    expect(Math.max(...x)).toBeGreaterThan(length - 0.01)
    expect(Math.min(...y)).toBeCloseTo(shape.sillY, 2)
    expect(Math.max(...y)).toBeCloseTo(shape.roofY, 2)
  })

  it('faces the ghost body outward: sides away from the middle, roof up', () => {
    for (const { centre, n, area } of faces(vanGhost(surface, length, true))) {
      if (area < 1e-8) continue
      expect(n[2] * (centre[2] - width / 2) + n[1] * (centre[1] - height / 2)).toBeGreaterThan(0)
    }
  })

  it('draws the low tier with at most half the triangles', () => {
    expect(triangles(vanSkin(surface, length, materials, false))).toBeLessThan(triangles(parts.skin) / 2)
    expect(triangles(vanGlass(surface, materials, false))).toBeLessThan(triangles(parts.glass) / 2)
  })
})

describe('van glass', () => {
  it.each(VAN_BODY_STYLES)('%s covers the windshield in front of the skin', (style) => {
    const { surface, shape, width } = van(style, [253, 176, 134])
    const all = vertices(vanGlass(surface, materials, true))
    const centre = all.filter(([, y, z]) => Math.abs(z - width / 2) < 0.3 && y > shape.cowl[1] + 0.1)
    expect(centre.length).toBeGreaterThan(5)
    for (const [x, y, z] of centre) expect(x).toBeLessThan(surface.nose(y, (z - width / 2) / (width / 2))[0])
  })
})
