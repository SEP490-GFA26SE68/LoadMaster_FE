import { describe, expect, test } from 'vitest'
import { PACKAGING_KINDS } from '@/types/packaging-kind'
import { cargoMarks, cargoSurface, cargoTint, CARGO_MARKS, markSize, standsUpright, whiteCoverage, type MarkedCargo } from '@/features/viewer3d/scene/cargo-marks'
import { STOP_COLORS } from '@/lib/stops'

/** Ma trận Machado, Oliveira, Fernandes 2009, mức nặng nhất, áp lên giá trị sáng tuyến tính. */
const VISION = {
  thường: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  'mù màu đỏ': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'mù màu lục': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  'mù màu lam': [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
} as const

const linear = (hex: string) => [1, 3, 5].map((at) => {
  const value = parseInt(hex.slice(at, at + 2), 16) / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
})
const see = (light: readonly number[], vision: keyof typeof VISION) =>
  VISION[vision].map((row) => Math.min(1, Math.max(0, row[0] * light[0] + row[1] * light[1] + row[2] * light[2])))
/** OKLab (Björn Ottosson 2020). */
function oklab([r, g, b]: readonly number[]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((value, index) => value - b[index]))

const cargo = (over: Partial<MarkedCargo> = {}): MarkedCargo => ({ fragile: false, orientation: 'LWH', ...over })

describe('marks say what the data says', () => {
  test('each handling class but the ordinary one has its own mark', () => {
    expect(cargoMarks(cargo({ handlingClass: 'STANDARD' }))).toEqual([])
    for (const handlingClass of ['FRAGILE', 'REFRIGERATED', 'HAZARDOUS', 'HIGH_VALUE'] as const) {
      expect(cargoMarks(cargo({ handlingClass }))).toEqual([handlingClass])
    }
  })

  test('nothing declared draws no mark', () => {
    expect(cargoMarks(cargo())).toEqual([])
  })

  test('a fragile package carries the glass once, next to the mark of its own class', () => {
    expect(cargoMarks(cargo({ fragile: true }))).toEqual(['FRAGILE'])
    expect(cargoMarks(cargo({ fragile: true, handlingClass: 'FRAGILE' }))).toEqual(['FRAGILE'])
    expect(cargoMarks(cargo({ fragile: true, handlingClass: 'HAZARDOUS', keepUpright: true }))).toEqual(['HAZARDOUS', 'FRAGILE', 'UPRIGHT'])
  })

  test('the upright arrows only appear when the nominal height really stands vertical', () => {
    for (const orientation of ['LWH', 'WLH'] as const) {
      expect(standsUpright(orientation)).toBe(true)
      expect(cargoMarks(cargo({ keepUpright: true, orientation }))).toEqual(['UPRIGHT'])
    }
    for (const orientation of ['LHW', 'WHL', 'HLW', 'HWL'] as const) {
      expect(standsUpright(orientation)).toBe(false)
      expect(cargoMarks(cargo({ keepUpright: true, orientation }))).toEqual([])
    }
  })
})

describe('the four numbers of an instance', () => {
  test('every declared packaging has its own surface and an undeclared one is plain', () => {
    const surfaces = [...PACKAGING_KINDS, undefined].map((packaging) => cargoSurface(cargo({ packaging }))[0])
    expect(surfaces).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  test('the marks sit in the slots from left to right', () => {
    expect(cargoSurface(cargo({ packaging: 'WOOD_CRATE' }))).toEqual([2, 0, 0, 1])
    const [, first, rest] = cargoSurface(cargo({ handlingClass: 'HAZARDOUS', fragile: true, keepUpright: true }))
    expect([first, rest % 8, Math.floor(rest / 8)].map((slot) => CARGO_MARKS[slot - 1])).toEqual(['HAZARDOUS', 'FRAGILE', 'UPRIGHT'])
  })

  test('a code the web does not know is drawn plain instead of failing', () => {
    expect(cargoSurface(cargo({ packaging: 'METAL_DRUM' as never, handlingClass: 'LIVE_ANIMAL' as never }))).toEqual([6, 0, 0, 1])
  })
})

describe('the stop colour keeps at least 80 % of a side', () => {
  const sizes = [0.1, 0.15, 0.2, 0.3, 0.4, 0.6, 0.9, 1.2, 2.4]
  test.each([[0, true], [1, true], [2, true], [3, true], [1, false], [2, false], [3, false]])('%i marks, label %s', (marks, label) => {
    for (const width of sizes) for (const height of sizes) expect(whiteCoverage(width, height, marks, label), `${width} × ${height}`).toBeLessThanOrEqual(0.2)
  })

  test('marks stay between 4 and 16 cm and disappear on a face too small to carry them', () => {
    expect(markSize(2.4, 2.4, 1)).toBeCloseTo(0.16)
    expect(markSize(0.4, 0.4, 1)).toBeCloseTo(0.112)
    expect(markSize(0.12, 0.6, 1)).toBe(0)
    expect(whiteCoverage(0.12, 0.6, 2, true)).toBe(0)
  })
})

describe('the small brightness offset between packages', () => {
  const ids = Array.from({ length: 1000 }, (_, index) => `PKG-${String(index).padStart(4, '0')}`)

  test('is fixed by the package id and never exceeds 4 %', () => {
    const tints = ids.map(cargoTint)
    expect(ids.map(cargoTint)).toEqual(tints)
    expect(Math.min(...tints)).toBeGreaterThanOrEqual(0.96)
    expect(Math.max(...tints)).toBeLessThanOrEqual(1.04)
    expect(Math.max(...tints) - Math.min(...tints)).toBeGreaterThan(0.07)
    expect(tints.reduce((sum, tint) => sum + tint, 0) / tints.length).toBeCloseTo(1, 2)
  })

  test.each(Object.keys(VISION) as (keyof typeof VISION)[])('leaves two stops at least five offsets apart (%s)', (vision) => {
    const seen = STOP_COLORS.map((hex) => {
      const light = linear(hex)
      const base = oklab(see(light, vision))
      const offset = Math.max(...[0.96, 1.04].map((tint) => distance(base, oklab(see(light.map((value) => Math.min(1, value * tint)), vision)))))
      return { base, offset }
    })
    for (let a = 0; a < seen.length; a++) for (let b = a + 1; b < seen.length; b++) {
      expect(distance(seen[a].base, seen[b].base), `điểm ${a + 1} và ${b + 1}`).toBeGreaterThanOrEqual(5 * Math.max(seen[a].offset, seen[b].offset))
    }
  })
})
