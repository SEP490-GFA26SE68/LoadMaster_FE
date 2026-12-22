import { describe, expect, test } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import type { LoadPlan, LoadUnplaced } from '@/features/optimization/load-plan-dto'
import { solverConstraintMessage } from '@/features/optimization/solver-constraints'
import { createTranslator } from '@/lib/i18n'
import { backendPlanScene } from './backend-plan-scene'

/**
 * Review 2 commitment (BM04 WF-04, F-12, DS-04b): the exact UnplacedReason per box. The server plan's `unplaced` list goes through
 * `backendPlanScene` (reason code of the solver → reason code of the viewer) and the package list prints
 * `viewer.unplacedReasons.<code>` plus one sentence per solver constraint (`serverPlans.constraints.<code>`).
 */
const VEHICLE: VehicleConfig = {
  id: '7', name: 'Xe tải F12', innerLengthCm: 400, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 1500,
  doorWidthCm: 200, doorHeightCm: 200, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
}

const unplaced = (code: string, reason: string | null, violatedConstraints?: string[]): LoadUnplaced => ({
  packageId: code, code, reason, size: { lengthCm: 50, widthCm: 40, heightCm: 30 }, weightKg: 12,
  ...(violatedConstraints ? { violatedConstraints } : {}),
})

const plan = (items: LoadUnplaced[]): LoadPlan => ({
  id: '501', tripId: '42', jobId: 'job-1', planType: 'GON_NHAT', complete: null, metrics: null, unfit: null, label: 'A', algorithmName: 'EP_DBLF', runAlgorithm: 'EP_DBLF',
  computationMs: null, name: null, volumePercent: null, payloadPercent: null, approved: false, approvedByName: null, centerOfGravityCm: null,
  frontAxleLoadKg: null, rearAxleLoadKg: null, manuallyEdited: false, stale: false, placements: [],
  unplaced: items,
})

const reasonsOf = (items: LoadUnplaced[]) =>
  backendPlanScene({ tripCode: 'TRIP-F12', plan: plan(items), vehicle: VEHICLE, stops: [] }).unplaced

const vi = createTranslator('vi')
const en = createTranslator('en')

describe('F-12 exact unplaced reason per box (commitment)', () => {
  test('TC-F12-W03 – each solver reason code becomes its own viewer reason, per box, in the order of the plan', () => {
    const scene = reasonsOf([
      unplaced('PK-01', 'OVER_WEIGHT'),
      unplaced('PK-02', 'NO_FEASIBLE_SPACE'),
      unplaced('PK-03', 'DOES_NOT_FIT_DIMENSIONS'),
      unplaced('PK-04', 'STACKING_CONFLICT'),
      unplaced('PK-05', 'LIFO_BLOCK'),
      unplaced('PK-06', 'PACKAGE_CANNOT_PASS_DOOR'),
      unplaced('PK-07', 'CONSTRAINT_VIOLATED'),
    ])
    expect(scene.map((item) => [item.name, item.reasonCode])).toEqual([
      ['PK-01', 'OVER_PAYLOAD'],
      ['PK-02', 'NO_SPACE'],
      ['PK-03', 'NO_ALLOWED_ORIENTATION'],
      ['PK-04', 'STACKING_VIOLATION'],
      ['PK-05', 'LIFO_VIOLATION'],
      ['PK-06', 'DOOR_TOO_SMALL'],
      ['PK-07', 'CONSTRAINT_VIOLATED'],
    ])
  })

  test('TC-F12-W03 – every viewer reason has its own Vietnamese and English text, no two reasons share a text', () => {
    const codes = ['NO_SPACE', 'OVER_PAYLOAD', 'DOOR_TOO_SMALL', 'NO_ALLOWED_ORIENTATION', 'STACKING_VIOLATION', 'LIFO_VIOLATION',
      'CONSTRAINT_VIOLATED', 'UNKNOWN'] as const
    for (const t of [vi, en]) {
      const texts = codes.map((code) => t(`viewer.unplacedReasons.${code}`))
      // A missing key comes back as the key itself
      for (const text of texts) expect(text).not.toMatch(/^viewer\./)
      expect(new Set(texts).size).toBe(codes.length)
    }
    expect(vi('viewer.unplacedReasons.OVER_PAYLOAD')).toBe('Vượt tải trọng tối đa của xe')
    expect(en('viewer.unplacedReasons.OVER_PAYLOAD')).toBe('Exceeds the vehicle max payload')
  })

  test('TC-F12-W03 – an unknown or missing solver reason falls back to UNKNOWN with a readable text, never a raw key', () => {
    const scene = reasonsOf([unplaced('PK-08', 'SOMETHING_NEW'), unplaced('PK-09', null)])
    expect(scene.map((item) => item.reasonCode)).toEqual(['UNKNOWN', 'UNKNOWN'])
    expect(vi('viewer.unplacedReasons.UNKNOWN')).toBe('Chưa xếp được, không rõ lý do')
    expect(en('viewer.unplacedReasons.UNKNOWN')).toBe('Not placed, reason unknown')
    // An unknown solver constraint code is still named in the sentence
    expect(solverConstraintMessage('BRAND_NEW_RULE', en)).toBe('Constraint BRAND_NEW_RULE blocked packing.')
  })

  test('TC-F12-W03 – a specific solver constraint wins over the generic CONSTRAINT_VIOLATED reason', () => {
    const scene = reasonsOf([
      unplaced('PK-10', 'CONSTRAINT_VIOLATED', ['STACK_PRESSURE_EXCEEDED']),
      unplaced('PK-11', 'CONSTRAINT_VIOLATED', ['LIFO_BLOCKED']),
      unplaced('PK-12', 'OVER_WEIGHT', ['WEIGHT_LIMIT_EXCEEDED']),
    ])
    expect(scene.map((item) => item.reasonCode)).toEqual(['STACKING_VIOLATION', 'LIFO_VIOLATION', 'OVER_PAYLOAD'])
  })

  test('TC-F12-W03 – DS-04b axle and support < 70 % boxes keep the generic reason and carry the exact constraint sentence', () => {
    // What the solver really writes for these two cases (OptimizeService TC-F12-W02 and TC-F12-W03)
    const scene = reasonsOf([
      unplaced('PK-13', 'CONSTRAINT_VIOLATED', ['AXLE_LOAD_EXCEEDED']),
      unplaced('PK-14', 'CONSTRAINT_VIOLATED', ['INSUFFICIENT_SUPPORT_AREA']),
    ])
    expect(scene.map((item) => [item.reasonCode, item.solverConstraints])).toEqual([
      ['CONSTRAINT_VIOLATED', ['AXLE_LOAD_EXCEEDED']],
      ['CONSTRAINT_VIOLATED', ['INSUFFICIENT_SUPPORT_AREA']],
    ])
    expect(solverConstraintMessage('AXLE_LOAD_EXCEEDED', vi)).toBe('Tải trên một trục vượt giới hạn khai của loại xe.')
    expect(solverConstraintMessage('INSUFFICIENT_SUPPORT_AREA', vi)).toBe('Đáy kiện không được đỡ đủ diện tích.')
    expect(solverConstraintMessage('AXLE_LOAD_EXCEEDED', en)).toBe('An axle load exceeds the limit declared on the vehicle type.')
    expect(solverConstraintMessage('INSUFFICIENT_SUPPORT_AREA', en)).toBe('The package base is not supported enough.')
  })
})
