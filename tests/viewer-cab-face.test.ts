import { describe, expect, test } from 'vitest'
import { bumperArea } from '@/features/viewer3d/scene/cab-bumper'
import { cabLampAreas } from '@/features/viewer3d/scene/cab-lamps'
import { deflectorHeight } from '@/features/viewer3d/scene/cab-roof'
import { cabSurface } from '@/features/viewer3d/scene/cab-surface'
import { layoutOf, sample } from './vehicle-fixtures'

/** Bốn cabin theo hạng, thùng kín; `inBumper`: hạng nặng để đèn trong cản thép, hạng nhỏ để đèn trên mặt sơn. */
const CABS = [
  { ...sample('light', 'TRUCK_BOX', 430, 190, 190, 1900), inBumper: false, lamps: 1 },
  { ...sample('medium', 'TRUCK_BOX', 600, 220, 210, 6000), inBumper: false, lamps: 2 },
  { ...sample('heavy', 'TRUCK_BOX', 760, 235, 235, 9000), inBumper: true, lamps: 1 },
  { ...sample('tandem', 'TRUCK_BOX', 960, 240, 250, 15000), inBumper: true, lamps: 2 },
] as const

const ys = (outline: readonly (readonly [number, number])[]) => outline.map(([, y]) => y)
const ss = (outline: readonly (readonly [number, number])[]) => outline.map(([s]) => s)

describe.each(CABS)('$name cab face', (item) => {
  const layout = layoutOf(item), surface = cabSurface(layout)
  const { cab } = layout
  const bumper = bumperArea(surface, layout), lamps = cabLampAreas(surface, layout)

  test('hangs the bumper under the cab, clear of the ground and in front of the steering wheel', () => {
    expect(bumper.top).toBeGreaterThan(cab.bottomY)
    expect(bumper.top - cab.bottomY).toBeLessThan(0.12)
    expect(bumper.bottom - layout.groundY).toBeGreaterThanOrEqual(0.2)
    expect(bumper.top - bumper.bottom).toBeGreaterThan(0.35)
    const steer = layout.axles.find(({ kind }) => kind === 'steer')!
    const end = surface.at(bumper.reach, cab.bottomY)[0]
    expect(end).toBeGreaterThan(cab.frontX + surface.look.bow)
    expect(end).toBeLessThan(steer.x - layout.wheelRadius)
  })

  test('puts the headlamps where that class carries them', () => {
    expect(lamps.head).toHaveLength(item.lamps)
    for (const outline of [...lamps.head, lamps.indicator, ...(lamps.fog ? [lamps.fog] : [])]) {
      const [low, high] = [Math.min(...ys(outline)), Math.max(...ys(outline))]
      if (item.inBumper) {
        expect(low).toBeGreaterThan(bumper.bottom)
        expect(high).toBeLessThan(bumper.top)
      } else {
        expect(low).toBeGreaterThan(bumper.top)
        expect(high).toBeLessThan(cab.beltY)
      }
      // Bên z lớn, không chạm giữa mặt trước và không vòng quá góc xe
      expect(Math.min(...ss(outline))).toBeGreaterThan(surface.marks[0] * 0.4)
      expect(Math.max(...ss(outline))).toBeLessThan(surface.marks[1] + 0.2)
    }
  })

  test('keeps the lamps apart from the grille and from each other', () => {
    const boxes = [...lamps.head, lamps.indicator].map((outline) => ({ s: [Math.min(...ss(outline)), Math.max(...ss(outline))], y: [Math.min(...ys(outline)), Math.max(...ys(outline))] }))
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
      const apart = a.s[1]! <= b.s[0]! + 1e-6 || b.s[1]! <= a.s[0]! + 1e-6 || a.y[1]! <= b.y[0]! + 1e-6 || b.y[1]! <= a.y[0]! + 1e-6
      expect(apart).toBe(true)
    }))
    const { grille } = surface.look, face = cab.beltY - cab.bottomY
    if (item.inBumper) return
    const top = cab.bottomY + face * grille.high, bottom = cab.bottomY + face * grille.low
    for (const { s, y } of boxes) {
      const beside = s[0]! >= surface.marks[0] * Math.max(grille.foot, grille.head)
      expect(beside || y[1]! <= bottom || y[0]! >= top).toBe(true)
    }
  })
})

describe('roof deflector', () => {
  const heightOf = (style: Parameters<typeof sample>[1], l: number, w: number, h: number, kg: number, extra = {}) => {
    const layout = layoutOf(sample('x', style, l, w, h, kg, extra))
    return { layout, height: deflectorHeight(cabSurface(layout), layout) }
  }

  test('reaches up to the box behind it and never above', () => {
    for (const [l, w, h, kg] of [[600, 220, 210, 6000], [760, 235, 235, 9000], [960, 240, 250, 15000]] as const) {
      const { layout, height } = heightOf('TRUCK_BOX', l, w, h, kg)
      expect(height).toBeGreaterThan(0.25)
      expect(layout.cab.topY + height).toBeLessThan(layout.boxTopY)
    }
  })

  test('is missing on the light cab, on a body no taller than the cab and on an open flatbed', () => {
    expect(heightOf('TRUCK_BOX', 430, 190, 190, 1900).height).toBe(0)
    expect(heightOf('TRUCK_BOX', 600, 220, 160, 6000).height).toBe(0)
    expect(heightOf('TRUCK_FLATBED', 600, 220, 210, 6000).height).toBe(0)
  })
})
