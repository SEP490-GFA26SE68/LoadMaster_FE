import { describe, expect, test } from 'vitest'
import { STOP_COLORS, stopColor } from '@/lib/stops'
import { sceneBox } from '@/test/scene'
import { createColorContext, placementColor } from './colors'

/**
 * Review 2 commitment (BM04 WF-04, F-12): boxes coloured by delivery stop. `placementColor` in mode `diem-giao` (the Planner default
 * colour mode) is the colour the 3D cargo instances are painted with.
 */
describe('F-12 stop-coloured boxes (commitment)', () => {
  const boxes = [
    sceneBox('A-1', 0, 0, 0, { stop: 1, packageId: 'A' }),
    sceneBox('A-2', 10, 0, 0, { stop: 1, packageId: 'A' }),
    sceneBox('B-1', 20, 0, 0, { stop: 1, packageId: 'B' }),
    sceneBox('C-1', 30, 0, 0, { stop: 2, packageId: 'C' }),
    sceneBox('D-1', 40, 0, 0, { stop: 3, packageId: 'D' }),
  ]
  const context = createColorContext({ placements: boxes })
  const colourOf = (id: string) => placementColor(boxes.find((b) => b.id === id)!, 'diem-giao', context)

  test('TC-F12-W02 – boxes of the same stop get the same colour, boxes of different stops get different colours', () => {
    expect(colourOf('A-1')).toBe(colourOf('A-2'))
    expect(colourOf('A-1')).toBe(colourOf('B-1'))
    expect(new Set([colourOf('A-1'), colourOf('C-1'), colourOf('D-1')]).size).toBe(3)
    // The exact Okabe–Ito colours of stops 1, 2 and 3
    expect([colourOf('A-1'), colourOf('C-1'), colourOf('D-1')]).toEqual(['#E69F00', '#56B4E9', '#009E73'])
  })

  test('TC-F12-W02 – eight stops get eight distinct colours; stop 9 wraps round to the colour of stop 1', () => {
    const eight = [1, 2, 3, 4, 5, 6, 7, 8].map(stopColor)
    expect(new Set(eight).size).toBe(8)
    expect(eight).toEqual([...STOP_COLORS])
    expect(stopColor(9)).toBe(stopColor(1))
    expect(placementColor(sceneBox('Z-1', 0, 0, 0, { stop: 9 }), 'diem-giao', context)).toBe('#E69F00')
  })

  test('TC-F12-W02 – colouring by source package keeps one colour per package and shades it inside the stop colour', () => {
    const shaded = (id: string) => placementColor(boxes.find((b) => b.id === id)!, 'kien-goc', context)
    // First package of stop 1 keeps the stop colour; the second package of stop 1 is darker (factor 1 − 0.35)
    expect(shaded('A-1')).toBe(shaded('A-2'))
    expect(shaded('A-1').toLowerCase()).toBe('#e69f00')
    expect(shaded('B-1')).not.toBe(shaded('A-1'))
    // A stop with one package keeps its stop colour
    expect(shaded('C-1').toLowerCase()).toBe('#56b4e9')
  })
})
