import { describe, expect, it } from 'vitest'
import { headerLines } from '../src/features/viewer3d/header-lines'

describe('headerLines', () => {
  it('gives the route name to the heading and both codes to the second line when the bar is wide', () => {
    expect(headerLines('TRIP-2026-0914', 'Long Bình - Biên Hoà', 'REV-001')).toEqual({
      route: 'Long Bình - Biên Hoà', wide: 'TRIP-2026-0914 · REV-001', narrow: 'REV-001',
    })
  })

  it('never repeats the trip code when the trip has no route name', () => {
    for (const title of [undefined, '', '   ', 'TRIP-2026-0914', ' trip-2026-0914 ']) {
      expect(headerLines('TRIP-2026-0914', title, 'REV-001')).toEqual({ route: null, wide: 'REV-001', narrow: 'REV-001' })
    }
  })

  it('has nothing to add when the heading already says the only code there is', () => {
    expect(headerLines('TRIP-2026-0914', undefined, null)).toEqual({ route: null, wide: null, narrow: null })
  })

  it('keeps the trip code only where the heading shows the route name when the plan has no code', () => {
    expect(headerLines('TRIP-2026-0914', 'Long Bình - Biên Hoà', null)).toEqual({
      route: 'Long Bình - Biên Hoà', wide: 'TRIP-2026-0914', narrow: null,
    })
  })
})
