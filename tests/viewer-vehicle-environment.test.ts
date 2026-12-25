import { describe, expect, it } from 'vitest'
import { STUDIO_PANELS, STUDIO_SIZE } from '../src/features/viewer3d/scene/vehicle-environment'

/** Hộp đèn studio phản chiếu lên sơn, kính, kim loại của xe: chỉ là hình minh hoạ, không đụng tới kiện hàng. */
describe('studio environment of the vehicle', () => {
  const inside = (value: number, half: number) => Math.abs(value) < half

  it('keeps every light panel inside the studio box', () => {
    for (const panel of STUDIO_PANELS) {
      panel.position.forEach((value, axis) => expect(inside(value, STUDIO_SIZE[axis] / 2), panel.name).toBe(true))
    }
  })

  it('lights from above first, with a weaker bounce from below for the underside', () => {
    const above = STUDIO_PANELS.filter((panel) => panel.position[1] > 0)
    const below = STUDIO_PANELS.filter((panel) => panel.position[1] < 0)
    expect(below).toHaveLength(1)
    expect(Math.max(...above.map((panel) => panel.intensity))).toBeGreaterThan(below[0].intensity)
  })

  it('has both long sides lit so neither flank of the body goes flat', () => {
    const sides = STUDIO_PANELS.filter((panel) => Math.abs(panel.position[2]) > STUDIO_SIZE[2] / 4)
    expect(sides.some((panel) => panel.position[2] > 0)).toBe(true)
    expect(sides.some((panel) => panel.position[2] < 0)).toBe(true)
  })

  it('takes every colour from a design token', () => {
    for (const panel of STUDIO_PANELS) expect(panel.token).toMatch(/^--(n|cyan)-\d+$/)
  })
})
