import { describe, expect, test } from 'vitest'
import { allowedRotations, fleetFitWarnings, type FleetBox, type FleetFitPackage } from './fleet-fit'
import { suggestPackingRules } from './packing-suggestion'

const VAN: FleetBox = { name: 'Van 1 tấn', lengthCm: 300, widthCm: 160, heightCm: 150, payloadKg: 1000 }
const TRUCK: FleetBox = { name: 'Tải 5 tấn', lengthCm: 620, widthCm: 235, heightCm: 240, payloadKg: 5000 }
const pkg = (over: Partial<FleetFitPackage> = {}): FleetFitPackage => ({
  lengthCm: 100, widthCm: 80, heightCm: 60, weightKg: 50, orientation: '', uprightOnly: false, ...over,
})

describe('allowedRotations', () => {
  test('empty or unreadable is all six; names and numbers map to the same orientation', () => {
    expect(allowedRotations('', false)).toEqual([0, 1, 2, 3, 4, 5])
    expect(allowedRotations('LWH|WLH', false)).toEqual([0, 1, 2, 3, 4, 5])
    expect(allowedRotations('hwl, 1', false)).toEqual([5, 1])
  })
  test('keep upright leaves only the standing orientations', () => {
    expect(allowedRotations('0,1,2,3', true)).toEqual([0, 2])
    expect(allowedRotations('4,5', true)).toEqual([0, 2])
  })
})

describe('fleetFitWarnings', () => {
  test('a package that fits a vehicle and is light enough has no warning', () => {
    expect(fleetFitWarnings(pkg(), [VAN, TRUCK])).toEqual([])
  })

  test('heavier than every payload: names the vehicle with the highest payload', () => {
    expect(fleetFitWarnings(pkg({ weightKg: 6000 }), [VAN, TRUCK])).toEqual([{ code: 'TOO_HEAVY', weightKg: 6000, vehicle: TRUCK }])
  })

  test('a long package fits only lying down; keep upright makes it fit nowhere', () => {
    const pole = pkg({ lengthCm: 50, widthCm: 50, heightCm: 400 })
    expect(fleetFitWarnings(pole, [TRUCK])).toEqual([])
    expect(fleetFitWarnings({ ...pole, uprightOnly: true }, [VAN, TRUCK])).toEqual([
      { code: 'TOO_LARGE', lengthCm: 50, widthCm: 50, heightCm: 400, vehicle: TRUCK },
    ])
  })

  test('no vehicles or missing figures say nothing', () => {
    expect(fleetFitWarnings(pkg({ weightKg: 99_999 }), [])).toEqual([])
    expect(fleetFitWarnings(pkg({ lengthCm: undefined, weightKg: undefined }), [VAN])).toEqual([])
  })
})

test('suggestions stay inside the package limits: top load and σ at most 50,000, layers at most 20', () => {
  const values = suggestPackingRules({ packaging: 'WOOD_CRATE', contents: 'STANDARD', lengthCm: 1500, widthCm: 1500, heightCm: 100, weightKg: 1 })!.values
  expect(values.maxTopLoadKg).toBe(50_000)
  expect(values.maxLayers).toBe(20)
  expect(values.topLoadCapacityKgM2).toBe(2500)
})

test('a packaging that bears load never gets σ or top load 0, even on a tiny top', () => {
  const values = suggestPackingRules({ packaging: 'FOAM_BOX', contents: 'STANDARD', lengthCm: 5, widthCm: 5, heightCm: 5, weightKg: 0.1 })!.values
  expect(values.stackable).toBe(true)
  expect(values.topLoadCapacityKgM2).toBe(150)
  expect(values.maxTopLoadKg).toBe(0.37)
})
