import { describe, expect, it } from 'vitest'
import { hudInsetsOf } from '../src/features/viewer3d/operations/hud-insets'

const stage = { left: 0, top: 56, right: 1440, bottom: 836 }
const panel = { left: 12, top: 68, right: 308, bottom: 300 }
const corner = { left: 700, top: 784, right: 1428, bottom: 824 }
const column = { left: 1096, top: 68, right: 1428, bottom: 772 }

describe('hudInsetsOf', () => {
  it('leaves room for the stop panel on the left and the corner row at the bottom', () => {
    expect(hudInsetsOf(stage, { panel, corner, column: null })).toEqual({ top: 0, right: 0, bottom: 64, left: 320 })
  })

  it('measures from the stage, not from the window', () => {
    const moved = { left: 100, top: 156, right: 1540, bottom: 936 }
    const shift = (b: typeof stage) => ({ left: b.left + 100, top: b.top + 100, right: b.right + 100, bottom: b.bottom + 100 })
    expect(hudInsetsOf(moved, { panel: shift(panel), corner: shift(corner), column: shift(column) })).toEqual(hudInsetsOf(stage, { panel, corner, column }))
  })

  it('ignores a panel that would take more than 40 percent of a narrow stage', () => {
    expect(hudInsetsOf({ ...stage, right: 760 }, { panel, corner, column: null }).left).toBe(0)
  })

  it('leaves room for the floating package column on the right', () => {
    expect(hudInsetsOf(stage, { panel, corner, column })).toEqual({ top: 0, right: 356, bottom: 64, left: 320 })
  })

  it('ignores a column that is not displayed (narrow screens)', () => {
    expect(hudInsetsOf(stage, { panel, corner, column: { left: 0, top: 0, right: 0, bottom: 0 } }).right).toBe(0)
  })

  it('has no insets when the HUD is not on screen', () => {
    expect(hudInsetsOf(stage, { panel: null, corner: null, column: null })).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
  })
})
