import { expect, test } from 'vitest'
import { optimizationRequestSchema } from '@/domain/models'
import { runMockCandidates } from '@/services/optimization'
import { toTryInput, TRY_DEFAULTS, type TryInput } from './try-form'
import { tryOutcome } from './try-outcome'
import { buildTryRequest, tryRequestIssues } from './try-request'

/** Đồng hồ giả: `runtimeMs` tất định. */
const clock = () => 0

function run(input: TryInput) {
  const request = buildTryRequest(input)
  return tryOutcome(input, request, runMockCandidates(request, { clock }).plans)
}

const DEFAULTS = toTryInput(TRY_DEFAULTS) as TryInput
/** Một loại thùng, một điểm giao. */
const ONE_STOP: TryInput = {
  truck: DEFAULTS.truck,
  cartons: [{ lengthCm: 60, widthCm: 40, heightCm: 40, weightKg: 15, quantity: 120, stop: 1 }],
}

test('the trial truck is the visitor\'s body with a full-size rear door, no obstacles and no axles; cartons are not must-load', () => {
  const request = buildTryRequest({
    truck: { lengthCm: 600.04, widthCm: 240, heightCm: 250, payloadKg: 5000.004 },
    cartons: [
      { lengthCm: 120, widthCm: 60, heightCm: 45, weightKg: 30, quantity: 4, stop: 1 },
      { lengthCm: 50, widthCm: 40, heightCm: 30, weightKg: 8.5, quantity: 10, stop: 3 },
    ],
  })
  expect(optimizationRequestSchema.safeParse(request).success).toBe(true)
  expect(request.vehicle).toMatchObject({
    innerLengthCm: 600,
    innerWidthCm: 240,
    innerHeightCm: 250,
    maxPayloadKg: 5000,
    doorWidthCm: 240,
    doorHeightCm: 250,
    doorPosition: 'REAR',
    obstacles: [],
  })
  expect(request.vehicle.axles).toBeUndefined()
  expect(request.packages.map(({ id, quantity, deliveryStop, mustLoad, keepUpright }) => ({ id, quantity, deliveryStop, mustLoad, keepUpright }))).toEqual([
    { id: 'TRY-1', quantity: 4, deliveryStop: 1, mustLoad: false, keepUpright: true },
    { id: 'TRY-2', quantity: 10, deliveryStop: 3, mustLoad: false, keepUpright: true },
  ])
  expect(request.settings.method).toBe('MOCK')
  expect(tryRequestIssues(request)).toEqual([])
})

const figures = (outcome: ReturnType<typeof run>) => outcome.plans.map(({ id, objective, metrics }) =>
  [id, objective, metrics?.usedLengthCm, metrics?.stopOverlapCm, metrics?.weightHeightKgCm])

test('the default run loads all 104 cartons of two stops in three plans, each the best at its own goal', () => {
  const outcome = run(DEFAULTS)
  expect(outcome.totalCount).toBe(104)
  expect(outcome.multiStop).toBe(true)
  expect(figures(outcome)).toEqual([
    ['A', 'GON_NHAT', 400, 80, 118_800],
    ['B', 'GOM_DIEM_GIAO', 460, 0, 112_500],
    ['C', 'VUNG_NHAT', 480, 80, 100_200],
  ])
  for (const plan of outcome.plans) {
    expect(plan.placedCount).toBe(104)
    expect(plan.unplaced).toEqual([])
    expect(plan.result.isMockResult).toBe(true)
    // (84 × 96.000 + 20 × 240.000) cm³ = 12,864 m³ trên 520 × 200 × 200 cm = 20,8 m³
    expect(plan.metrics?.volumeFill).toBeCloseTo(0.6185, 4)
  }
  expect(outcome.best.packed).toBeUndefined()
  expect([...(outcome.best.usedLength ?? [])]).toEqual(['A'])
  expect([...(outcome.best.stopOverlap ?? [])]).toEqual(['B'])
  expect([...(outcome.best.weightHeight ?? [])]).toEqual(['C'])
})

test('with one stop there is no overlap to compare, and a goal that repeats a layout gives no plan of its own', () => {
  const outcome = run(ONE_STOP)
  expect(outcome.totalCount).toBe(120)
  expect(outcome.multiStop).toBe(false)
  expect(figures(outcome)).toEqual([
    ['A', 'GON_NHAT', 360, 0, 108_000],
    ['B', 'VUNG_NHAT', 480, 0, 72_000],
  ])
  for (const plan of outcome.plans) expect(plan.placedCount).toBe(120)
  // Mọi phương án xếp hết: không ai "tốt nhất" ở số kiện xếp được
  expect(outcome.best.packed).toBeUndefined()
  expect(outcome.best.stopOverlap).toBeUndefined()
  expect([...(outcome.best.usedLength ?? [])]).toEqual(['A'])
  expect([...(outcome.best.weightHeight ?? [])]).toEqual(['B'])
})

test('a run where every goal picks the same layout gives one plan and marks nothing as best', () => {
  const outcome = run({
    ...ONE_STOP,
    cartons: [...ONE_STOP.cartons, { lengthCm: 40, widthCm: 30, heightCm: 30, weightKg: 8, quantity: 60, stop: 2 }],
  })
  expect(outcome.multiStop).toBe(true)
  expect(figures(outcome)).toEqual([['A', 'GON_NHAT', 480, 0, 128_160]])
  expect(outcome.best).toEqual({})
})

test('cartons over the payload are left out with their reason, grouped by carton type', () => {
  const outcome = run({
    truck: { lengthCm: 600, widthCm: 240, heightCm: 250, payloadKg: 100 },
    cartons: [
      { lengthCm: 40, widthCm: 30, heightCm: 30, weightKg: 1, quantity: 2, stop: 1 },
      { lengthCm: 60, widthCm: 40, heightCm: 40, weightKg: 60, quantity: 3, stop: 1 },
    ],
  })
  for (const plan of outcome.plans) {
    expect(plan.placedCount + plan.unplaced.reduce((sum, item) => sum + item.count, 0)).toBe(5)
    expect(plan.unplaced).toEqual([{ kind: 1, reason: 'OVER_PAYLOAD', count: 2 }])
  }
})

test('a carton too big for the door does not fail the run: it is reported, the rest is loaded', () => {
  const input: TryInput = {
    truck: { lengthCm: 400, widthCm: 200, heightCm: 200, payloadKg: 5000 },
    cartons: [
      { lengthCm: 50, widthCm: 50, heightCm: 50, weightKg: 10, quantity: 2, stop: 1 },
      { lengthCm: 250, widthCm: 250, heightCm: 100, weightKg: 10, quantity: 1, stop: 1 },
    ],
  }
  expect(tryRequestIssues(buildTryRequest(input))).toEqual([])
  for (const plan of run(input).plans) {
    expect(plan.placedCount).toBe(2)
    expect(plan.unplaced).toEqual([{ kind: 1, reason: 'DOOR_TOO_SMALL', count: 1 }])
  }
})
