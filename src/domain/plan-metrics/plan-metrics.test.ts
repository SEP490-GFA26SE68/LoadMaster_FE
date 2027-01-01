import { describe, expect, test } from 'vitest'
import type { PackageInstance } from '@/domain/cargo'
import { SPEC_CARTON_A, SPEC_CARTON_A_PLACEMENT } from '@/domain/fixtures/spec-samples'
import type { PackagePlacement, VehicleConfig } from '@/domain/models'
import { planMetricsOf, restraintOf, stopOverlapCm } from '@/domain/plan-metrics'

/** Thùng 400 × 200 × 200 cm (16 m³), chở 1.000 kg, không vật cản, chưa khai trục. */
const VEHICLE: VehicleConfig = {
  id: 'V', name: 'Xe thử', innerLengthCm: 400, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 1000,
  doorWidthCm: 200, doorHeightCm: 200, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
}

type BoxSpec = { at: [number, number, number]; size: [number, number, number]; unload?: number }

function placed(id: string, { at, size, unload = 1 }: BoxSpec): PackagePlacement {
  return {
    ...SPEC_CARTON_A_PLACEMENT, packageInstanceId: id, xCm: at[0], yCm: at[1], zCm: at[2],
    placedLengthCm: size[0], placedWidthCm: size[1], placedHeightCm: size[2], unloadingOrder: unload,
  }
}

function instance(packageInstanceId: string, deliveryStop: number, weightKg: number): PackageInstance {
  const { id: _id, name: _name, quantity: _quantity, ...rules } = SPEC_CARTON_A
  return { ...rules, packageInstanceId, deliveryStop, weightKg }
}

/** B (điểm 2, 40 kg) sát vách trước; A-1 (điểm 1, 10 kg) trên sàn, A-2 (điểm 1, 10 kg) đè lên A-1 và nhô ra 20 cm; C chưa xếp. */
const PLACEMENTS = [
  placed('B', { at: [0, 0, 0], size: [100, 100, 100], unload: 3 }),
  placed('A-1', { at: [80, 100, 0], size: [100, 100, 100], unload: 2 }),
  placed('A-2', { at: [100, 100, 100], size: [100, 100, 100], unload: 1 }),
]
const INSTANCES = [instance('B', 2, 40), instance('A-1', 1, 10), instance('A-2', 1, 10), instance('C', 1, 5)]

describe('planMetricsOf', () => {
  const metrics = planMetricsOf({ vehicle: VEHICLE, placements: PLACEMENTS, instances: INSTANCES })!

  test('length, fill, support and weight × height are measured on the placements themselves', () => {
    // 200 / 400 cm; 3 m³ / 16 m³; 60 / 1.000 kg; A-2: 80 × 100 trên 100 × 100; 10 kg × 100 cm
    expect(metrics).toMatchObject({
      usedLengthCm: 200, usedLengthRatio: 0.5, volumeFill: 0.1875, weightFill: 0.06,
      packedCount: 3, totalCount: 4, minSupportRatio: 0.8, weightHeightKgCm: 1000,
    })
  })

  test('each stop with cargo has its span, load and unload order, in delivery order', () => {
    expect(metrics.stops).toStrictEqual([
      { stop: 1, packageCount: 2, weightKg: 20, volumeCm3: 2_000_000, startXCm: 80, endXCm: 200, farthestFromDoorCm: 320, unloadOrder: ['A-2', 'A-1'] },
      { stop: 2, packageCount: 1, weightKg: 40, volumeCm3: 1_000_000, startXCm: 0, endXCm: 100, farthestFromDoorCm: 400, unloadOrder: ['B'] },
    ])
  })

  test('stops that share 20 cm of the floor length overlap by 20 cm', () => {
    expect(metrics.stopOverlapCm).toBe(20)
  })

  test('the centre of gravity is a reference, and a truck without axles has no axle loads', () => {
    expect(metrics.reference).toStrictEqual({ centerOfGravityCm: { x: 80, y: 83.3, z: 66.7 }, frontAxleKg: null, rearAxleKg: null })
  })

  test('axle loads follow the lever rule when the truck declares its axles', () => {
    // 60 kg ở x = 80, trục 0 và 400: sau 60 × 80 / 400 = 12 kg, trước 48 kg
    const axles = [{ positionXCm: 0, emptyLoadKg: 100, maxLoadKg: 500 }, { positionXCm: 400, emptyLoadKg: 200, maxLoadKg: 500 }]
      .map((axle, index) => ({ id: `AX-${index}`, name: `Trục ${index}`, ...axle }))
    const withAxles = planMetricsOf({ vehicle: { ...VEHICLE, axles }, placements: PLACEMENTS, instances: INSTANCES })!
    expect(withAxles.reference).toMatchObject({ frontAxleKg: 148, rearAxleKg: 212 })
  })

  test('an empty plan has no metrics at all rather than a row of zeros', () => {
    expect(planMetricsOf({ vehicle: VEHICLE, placements: [], instances: INSTANCES })).toBeNull()
  })
})

test('stops that only touch do not overlap', () => {
  const spans = [{ stop: 1, startXCm: 200, endXCm: 300 }, { stop: 2, startXCm: 100, endXCm: 250 }, { stop: 4, startXCm: 0, endXCm: 100 }]
  // 1–2: 200→250; 2–4: chỉ chạm nhau ở 100
  expect(stopOverlapCm(spans)).toBe(50)
})

test('stop overlap adds up every pair of stops, not only consecutive ones', () => {
  // 1–2 và 2–3 chỉ chạm nhau ở 60; 1–3 nằm chung trọn 0→60
  const spans = [{ stop: 1, startXCm: 0, endXCm: 60 }, { stop: 2, startXCm: 60, endXCm: 120 }, { stop: 3, startXCm: 0, endXCm: 60 }]
  expect(stopOverlapCm(spans)).toBe(60)
  // Ba điểm cùng chiếm một đoạn 60 cm: ba cặp, mỗi cặp 60
  expect(stopOverlapCm(spans.map((span) => ({ ...span, startXCm: 0, endXCm: 60 })))).toBe(180)
})

describe('restraintOf', () => {
  const only = (...placements: PackagePlacement[]) => restraintOf(VEHICLE, placements).packages

  test('a box against the front wall with open sides slides in a bend, and does not tip at width / height 0.6', () => {
    expect(only(placed('X', { at: [0, 70, 0], size: [100, 60, 100] }))).toStrictEqual([{ packageInstanceId: 'X', tipsWhen: [], slidesWhen: ['CORNERING'] }])
  })

  test('a tall narrow box standing free tips and slides in both situations', () => {
    // 40 / 100 = 0,4 < 0,5 g và < 0,8 g
    expect(only(placed('X', { at: [100, 80, 0], size: [40, 40, 100] })))
      .toStrictEqual([{ packageInstanceId: 'X', tipsWhen: ['BRAKING', 'CORNERING'], slidesWhen: ['BRAKING', 'CORNERING'] }])
  })

  test('a gap of 15 cm still holds, 16 cm does not', () => {
    const wide = (xCm: number) => placed('X', { at: [xCm, 0, 0], size: [100, 200, 100] })
    expect([only(wide(15)), only(wide(16))]).toStrictEqual([[], [{ packageInstanceId: 'X', tipsWhen: [], slidesWhen: ['BRAKING'] }]])
  })

  test('a blocker lower than half the box stops it sliding but not tipping', () => {
    const low = placed('LOW', { at: [0, 0, 0], size: [100, 200, 40] })
    const tall = placed('TALL', { at: [110, 0, 0], size: [60, 200, 100] })
    expect(only(low, tall)).toStrictEqual([{ packageInstanceId: 'TALL', tipsWhen: ['BRAKING'], slidesWhen: [] }])
  })

  test('a neighbour on one side only leaves the box free in the other bend', () => {
    const left = placed('LEFT', { at: [0, 0, 0], size: [100, 100, 100] })
    const right = placed('RIGHT', { at: [0, 100, 0], size: [100, 60, 100] })
    // Bên phải của RIGHT còn 40 cm; LEFT có vách trái và RIGHT chắn
    expect(only(left, right)).toStrictEqual([{ packageInstanceId: 'RIGHT', tipsWhen: [], slidesWhen: ['CORNERING'] }])
  })

  test('an obstacle of the truck holds a box like a neighbour does', () => {
    const arch = { id: 'O', type: 'OTHER' as const, xCm: 0, yCm: 0, zCm: 0, lengthCm: 100, widthCm: 200, heightCm: 60, loadBearing: false }
    const box = placed('X', { at: [105, 0, 0], size: [60, 200, 100] })
    expect(restraintOf({ ...VEHICLE, obstacles: [arch] }, [box]).packages).toStrictEqual([])
  })

  test('tipping and sliding are counted apart, with the assumptions beside them', () => {
    const free = placed('FREE', { at: [100, 80, 0], size: [40, 40, 100] })
    const flat = placed('FLAT', { at: [0, 70, 0], size: [40, 60, 40] })
    expect(restraintOf(VEHICLE, [flat, free])).toMatchObject({
      looseCount: 2, tipCount: 1, slideCount: 2, brakingG: 0.8, corneringG: 0.5, friction: 0.3, maxGapCm: 15, frictionAssumed: true,
    })
  })
})
