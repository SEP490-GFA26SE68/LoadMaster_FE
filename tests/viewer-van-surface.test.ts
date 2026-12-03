import { describe, expect, it } from 'vitest'
import { vanProfile } from '@/features/viewer3d/scene/van-profile'
import { vanShapeOf } from '@/features/viewer3d/scene/van-shape'
import { vanSurface } from '@/features/viewer3d/scene/van-surface'
import { VAN_BODY_STYLES } from '@/types/vehicle-body-style'

/** Lòng thùng (cm): nhỏ, xe tham chiếu, dài cao, và trục trước khai xa — mặt cong phải đứng vững ở mọi số. */
const BOXES = [[150, 120, 110], [170, 127, 119], [253, 176, 134], [308, 178, 189], [330, 180, 200], [420, 190, 210], [120, 100, 80]] as const
const CASES = VAN_BODY_STYLES.flatMap((style) => BOXES.map((box) => [style, box] as const))

const shapeFor = (style: (typeof VAN_BODY_STYLES)[number], [l, w, h]: readonly [number, number, number]) =>
  vanShapeOf({ innerLengthCm: l, innerWidthCm: w, innerHeightCm: h, maxPayloadKg: 900 }, style)

describe('van profile', () => {
  it.each(CASES)('%s %j rises without folding back, from the sill to a level roof ahead of the cargo box', (style, box) => {
    const shape = shapeFor(style, box)
    const { points, bumperTop, hoodEdge, cowl, glassTop, roofStart } = vanProfile(shape)
    expect(points[0]![1]).toBeCloseTo(shape.sillY, 6)
    expect(points.at(-1)![1]).toBeCloseTo(shape.roofY, 6)
    expect(points.at(-1)![0]).toBeCloseTo(roofStart, 6)
    points.slice(1).forEach(([, y], i) => expect(y).toBeGreaterThan(points[i]![1]))
    expect(Math.max(...points.map(([x]) => x))).toBeLessThan(-0.04)
    expect(Math.min(...points.map(([x]) => x))).toBeGreaterThan(shape.front - 0.1)
    expect(shape.sillY).toBeLessThan(bumperTop)
    expect(bumperTop).toBeLessThan(hoodEdge)
    expect(hoodEdge).toBeLessThan(cowl)
    expect(cowl).toBeLessThan(glassTop)
    expect(glassTop).toBeLessThan(shape.roofY)
  })

  it('has no corner sharper than 35 degrees between two consecutive segments of the nose', () => {
    for (const style of VAN_BODY_STYLES) {
      const { points } = vanProfile(shapeFor(style, [253, 176, 134]))
      for (let i = 2; i < points.length; i++) {
        const [a, b, c] = [points[i - 2]!, points[i - 1]!, points[i]!]
        const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])
        const folded = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))
        expect(folded * 180 / Math.PI, `${style} điểm ${i}`).toBeLessThan(35)
      }
    }
  })
})

describe('van surface', () => {
  it.each(CASES)('%s %j never dips into the cargo box: sides and shoulders stay outside it', (style, box) => {
    const shape = shapeFor(style, box)
    const [, w, h] = box.map((cm) => cm / 100) as [number, number, number]
    const surface = vanSurface(shape, w, h)
    for (let y = 0; y <= h + 1e-9; y += h / 60) expect(surface.halfWidth(0.5, Math.min(h, y))).toBeGreaterThan(w / 2 + 0.005)
    expect(surface.halfWidth(0.5, shape.roofY)).toBeLessThan(surface.halfWidth(0.5, h * 0.5))
  })

  it.each(CASES)('%s %j nose wraps from side to side and joins the flank without a step', (style, box) => {
    const shape = shapeFor(style, box)
    const [, w, h] = box.map((cm) => cm / 100) as [number, number, number]
    const surface = vanSurface(shape, w, h)
    for (let y = shape.sillY; y <= shape.roofY + 1e-9; y += (shape.roofY - shape.sillY) / 25) {
      const centre = surface.nose(y, 0)
      expect(centre[0]).toBeCloseTo(surface.frontX(y), 6)
      expect(centre[2]).toBeCloseTo(w / 2, 6)
      for (const side of [-1, 1] as const) {
        const edge = surface.nose(y, side), flank = surface.sidePoint(edge[0], y, side)
        expect(edge[0]).toBeLessThan(-0.04)
        expect(Math.hypot(edge[0] - flank[0], edge[1] - flank[1], edge[2] - flank[2])).toBeLessThan(1e-6)
      }
      expect(surface.nose(y, 1)[2] - w / 2).toBeCloseTo(w / 2 - surface.nose(y, -1)[2], 6)
    }
  })

  it.each(VAN_BODY_STYLES)('%s keeps the bumper corner ahead of the front wheel arch', (style) => {
    const shape = shapeFor(style, [253, 176, 134])
    const surface = vanSurface(shape, 1.76, 1.34)
    for (let y = shape.sillY; y <= 0; y += 0.05) {
      expect(surface.nose(y, 1)[0]).toBeLessThanOrEqual(shape.axles[0]! - shape.archRadius + 1e-6)
    }
  })

  it('pushes offset points outward along the surface normal', () => {
    const shape = shapeFor('VAN_MID', [253, 176, 134])
    const surface = vanSurface(shape, 1.76, 1.34)
    const y = (shape.cowl[1] + shape.roofY) / 2
    expect(surface.frontPoint(y, 0, 0.02)[0]).toBeLessThan(surface.frontPoint(y, 0, 0)[0])
    expect(surface.frontPoint(y, 0, 0.02)[1]).toBeGreaterThan(surface.frontPoint(y, 0, 0)[1])
    expect(surface.sidePoint(0.5, 0.5, 1, 0.02)[2]).toBeGreaterThan(surface.sidePoint(0.5, 0.5, 1)[2] + 0.015)
    expect(surface.sidePoint(0.5, 0.5, -1, 0.02)[2]).toBeLessThan(surface.sidePoint(0.5, 0.5, -1)[2] - 0.015)
  })
})
