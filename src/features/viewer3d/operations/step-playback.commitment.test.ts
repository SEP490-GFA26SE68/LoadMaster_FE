import { describe, expect, test } from 'vitest'
import { axleLoadsOf, checkAxleLoads, checkCenterOfGravity } from '@/domain/metrics'
import type { VehicleConfig } from '@/domain/models'
import type { LoadPlan, LoadPlacement } from '@/features/optimization/load-plan-dto'
import { backendPlanScene } from '../backend-plan-scene'
import { cargoAtStep } from './cargo-at-step'
import { cargoCenterOfMass } from './operations-model'
import { deriveSceneSemantics } from './scene-semantics'

/**
 * Review 2 commitment (BM04 WF-04, F-12): step-by-step 3D loading view, centre of gravity and axle gauges.
 * The data path is the real one of the backend Planner: server plan → `backendPlanScene` → `deriveSceneSemantics` (what the 3D scene
 * draws at a step) and `cargoAtStep` → `cargoCenterOfMass` → `axleLoadsOf` / `checkAxleLoads` / `checkCenterOfGravity` (the gauges).
 *
 * Fixture, all boxes 100 × 100 × 100 cm in a 400 × 200 × 200 cm box:
 *   step 1 PK-01 stop 3, 200 kg at x 0   y 0      step 4 PK-04 stop 1, 400 kg at x 200
 *   step 2 PK-02 stop 3, 200 kg at x 0   y 100    step 5 PK-05 stop 1, 800 kg at x 300
 *   step 3 PK-03 stop 2, 400 kg at x 100 y 0
 * Axles: front at x −100 (empty 1,000 kg, max 2,000), rear at x 300 (empty 800 kg, max 2,000) → wheelbase 400 cm.
 */
const VEHICLE: VehicleConfig = {
  id: '7', name: 'Xe tải F12', innerLengthCm: 400, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 3000,
  doorWidthCm: 200, doorHeightCm: 200, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
  axles: [
    { id: 'AX-1', name: 'Trục trước', positionXCm: -100, emptyLoadKg: 1000, maxLoadKg: 2000 },
    { id: 'AX-2', name: 'Trục sau', positionXCm: 300, emptyLoadKg: 800, maxLoadKg: 2000 },
  ],
}

const box = (step: number, stop: number, weightKg: number, x: number, y = 0): LoadPlacement => ({
  id: String(10 + step), packageId: String(300 + step), code: `PK-0${step}`, weightKg, x, y, z: 0, lengthCm: 100, widthCm: 100, heightCm: 100,
  rotationType: 0, step, pinned: false, stopId: null, stopSequence: stop,
})

const PLAN: LoadPlan = {
  id: '501', tripId: '42', jobId: 'job-1', objective: 'MAX_VOLUME', label: 'A', algorithmName: 'EP_DBLF', runAlgorithm: 'EP_DBLF',
  computationMs: null, name: null, volumePercent: null, payloadPercent: null, approved: false, approvedByName: null, centerOfGravityCm: null,
  frontAxleLoadKg: null, rearAxleLoadKg: null, rehandlingCount: null, manuallyEdited: false, stale: false, stopZones: null, unplaced: [],
  placements: [box(1, 3, 200, 0), box(2, 3, 200, 0, 100), box(3, 2, 400, 100), box(4, 1, 400, 200), box(5, 1, 800, 300)],
}

const STOPS = [
  { id: '91', sequence: 1, name: 'Điểm 1', deadline: null },
  { id: '92', sequence: 2, name: 'Điểm 2', deadline: null },
  { id: '93', sequence: 3, name: 'Điểm 3', deadline: null },
]

const scene = backendPlanScene({ tripCode: 'TRIP-F12', plan: PLAN, vehicle: VEHICLE, stops: STOPS })
const ids = (items: readonly { id: string }[]) => items.map((item) => item.id)
const atLoadingStep = (step: number) =>
  cargoAtStep(scene.placements, { kind: 'loading', step, totalSteps: 5, unloadedIds: new Set(), unloadTotal: 5 })

describe('F-12 step-by-step loading view (commitment)', () => {
  test('TC-F12-W01 – step 3 of 5 shows only the boxes with step ≤ 3; the next box is a ghost, later boxes are hidden', () => {
    const view = deriveSceneSemantics(scene.placements, { kind: 'loading', step: 3 })
    const visibility = Object.fromEntries([...view.appearanceById].map(([id, a]) => [id, [a.visibility, a.state]]))
    expect(visibility).toEqual({
      'PK-01': ['opaque', 'loaded'],
      'PK-02': ['opaque', 'loaded'],
      'PK-03': ['opaque', 'current'],
      'PK-04': ['dim', 'next'],
      'PK-05': ['hidden', 'future'],
    })
    expect(view.currentId).toBe('PK-03')
    expect(view.nextId).toBe('PK-04')
    // Only boxes on the truck count for the centre of gravity
    expect(ids(view.massPlacements)).toEqual(['PK-01', 'PK-02', 'PK-03'])
  })

  test('TC-F12-W01 – the cargo set behind the gauges follows the step: n / N while mid-way, the whole plan at the last step', () => {
    expect(ids(atLoadingStep(1).placements)).toEqual(['PK-01'])
    expect(atLoadingStep(1).at).toEqual({ step: 1, total: 5 })
    expect(ids(atLoadingStep(3).placements)).toEqual(['PK-01', 'PK-02', 'PK-03'])
    expect(atLoadingStep(3).at).toEqual({ step: 3, total: 5 })
    expect(ids(atLoadingStep(5).placements)).toEqual(['PK-01', 'PK-02', 'PK-03', 'PK-04', 'PK-05'])
    expect(atLoadingStep(5).at).toBeNull()
  })

  test('TC-F12-W01 – unloading playback: boxes already unloaded leave the view and the gauges', () => {
    const unloaded = new Set(['PK-05', 'PK-04'])
    const view = deriveSceneSemantics(scene.placements, { kind: 'unloading', step: 0, unloadedIds: unloaded })
    expect(view.appearanceById.get('PK-05')?.visibility).toBe('hidden')
    expect(view.appearanceById.get('PK-04')?.visibility).toBe('hidden')
    expect(view.appearanceById.get('PK-03')?.visibility).toBe('opaque')
    const cargo = cargoAtStep(scene.placements, { kind: 'unloading', step: 0, totalSteps: 5, unloadedIds: unloaded, unloadTotal: 5 })
    expect(ids(cargo.placements)).toEqual(['PK-01', 'PK-02', 'PK-03'])
    expect(cargo.at).toEqual({ step: 2, total: 5 })
  })
})

describe('F-12 centre of gravity gauge (commitment)', () => {
  test('TC-F12-W04 – centre of gravity of the whole plan is the weighted centre of the boxes and warns on the lateral offset only', () => {
    // x = (200·50 + 200·50 + 400·150 + 400·250 + 800·350) / 2,000 = 230; y = 120,000 / 2,000 = 60; z = 50
    const mass = cargoCenterOfMass(atLoadingStep(5).placements)
    expect(mass).toEqual({ weightKg: 2000, position: { x: 230, y: 60, z: 50 } })
    // Lateral |60 − 100| = 40 cm > 15 % × 200 = 30 cm; longitudinal |230 − 200| = 30 ≤ 60; height 50 ≤ 100
    expect(checkCenterOfGravity(VEHICLE, mass!.position)).toEqual([
      { code: 'COG_LATERAL', severity: 'warning', params: { offsetCm: 40, limitCm: 30 } },
    ])
  })

  test('TC-F12-W04 – at step 3 the centre of gravity moves to the front and the gauge warns toward the front', () => {
    // x = (10,000 + 10,000 + 60,000) / 800 = 100; y = (10,000 + 30,000 + 20,000) / 800 = 75
    const mass = cargoCenterOfMass(atLoadingStep(3).placements)
    expect(mass).toEqual({ weightKg: 800, position: { x: 100, y: 75, z: 50 } })
    expect(checkCenterOfGravity(VEHICLE, mass!.position)).toEqual([
      { code: 'COG_LONGITUDINAL', severity: 'warning', params: { offsetCm: 100, limitCm: 60, toward: 'front' } },
    ])
  })
})

describe('F-12 axle gauges (commitment)', () => {
  const loadsAt = (step: number) => {
    const mass = cargoCenterOfMass(atLoadingStep(step).placements)
    return axleLoadsOf(VEHICLE, { totalKg: mass?.weightKg ?? 0, centerXCm: mass?.position.x })
  }

  test('TC-F12-W05 – at step 3 the lever model splits 800 kg evenly: front 1,400 / 2,000 kg, rear 1,200 / 2,000 kg, nothing over', () => {
    const loads = loadsAt(3)
    expect(loads).toMatchObject({
      status: 'computed',
      front: { emptyLoadKg: 1000, cargoLoadKg: 400, loadKg: 1400, limitKg: 2000 },
      rear: { emptyLoadKg: 800, cargoLoadKg: 400, loadKg: 1200, limitKg: 2000 },
    })
    expect(checkAxleLoads(loads)).toEqual([])
  })

  test('TC-F12-W05 – the full plan overloads the rear axle: 2,450 kg against 2,000 kg, 450 kg over, and it is a blocking error', () => {
    // rear cargo = 2,000 × (230 − (−100)) / 400 = 1,650 kg; front cargo = 350 kg
    const loads = loadsAt(5)
    expect(loads).toMatchObject({
      status: 'computed',
      front: { cargoLoadKg: 350, loadKg: 1350, limitKg: 2000 },
      rear: { cargoLoadKg: 1650, loadKg: 2450, limitKg: 2000 },
    })
    expect(checkAxleLoads(loads)).toEqual([
      { code: 'AXLE_OVERLOAD', severity: 'error', params: { group: 'rear', loadKg: 2450, limitKg: 2000, overKg: 450 } },
    ])
  })

  test('TC-F12-W05 – a vehicle that declares one axle gets no gauge figures, only the reason', () => {
    const oneAxle = { ...VEHICLE, axles: [VEHICLE.axles![0]!] }
    expect(axleLoadsOf(oneAxle, { totalKg: 2000, centerXCm: 230 })).toEqual({ status: 'unavailable', reason: 'SINGLE_AXLE' })
    expect(checkAxleLoads(axleLoadsOf(oneAxle, { totalKg: 2000, centerXCm: 230 }))).toEqual([])
  })
})
