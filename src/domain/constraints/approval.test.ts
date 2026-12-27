import { expect, test } from 'vitest'
import { approvalBlockers, blockerSummary, deadlineReview, type ConstraintIssue } from '@/domain/constraints'
import type { UnplacedPackage } from '@/domain/models'

const OVERLAP: ConstraintIssue = { code: 'OVERLAP', severity: 'error', packageInstanceId: 'PKG-001-02', relatedIds: ['PKG-001-01'], params: {} }
const LEANING: ConstraintIssue = { code: 'COG_LATERAL', severity: 'warning', params: { offsetCm: 90, limitCm: 24 } }
const REAR_OVERLOAD: ConstraintIssue = { code: 'AXLE_OVERLOAD', severity: 'warning', params: { group: 'rear', loadKg: 6240.5, limitKg: 6000, overKg: 240.5 } }

function unplaced(...ids: string[]): UnplacedPackage[] {
  return ids.map((packageInstanceId) => ({ packageInstanceId, reasonCode: 'NO_SPACE', message: 'Hết chỗ' }))
}

test('a current plan with every package placed can be approved, warnings included — an axle over its limit is one of them', () => {
  expect(approvalBlockers({ issues: [LEANING, REAR_OVERLOAD], unplacedPackages: [], stale: false })).toStrictEqual({
    canApprove: true, issues: [], unplacedCount: 0, stale: false,
  })
})

test('engine errors block approval', () => {
  expect(approvalBlockers({ issues: [LEANING, OVERLAP], unplacedPackages: [], stale: false })).toStrictEqual({
    canApprove: false, issues: [OVERLAP], unplacedCount: 0, stale: false,
  })
})

test('any package left behind blocks approval, whichever package it is', () => {
  expect(approvalBlockers({ issues: [], unplacedPackages: unplaced('PKG-001-02', 'PKG-002-01', 'PKG-001-04'), stale: false })).toStrictEqual({
    canApprove: false, issues: [], unplacedCount: 3, stale: false,
  })
})

test('a stale revision cannot be approved even without any issue', () => {
  expect(approvalBlockers({ issues: [], unplacedPackages: [], stale: true })).toStrictEqual({
    canApprove: false, issues: [], unplacedCount: 0, stale: true,
  })
})

test('the blocker summary counts each kind of reason apart: stale, packages left behind, constraint errors', () => {
  const blockers = approvalBlockers({
    issues: [LEANING, OVERLAP, REAR_OVERLOAD, OVERLAP], unplacedPackages: unplaced('PKG-001-02', 'PKG-002-01'), stale: true,
  })
  expect(blockerSummary(blockers)).toStrictEqual({ stale: true, unplaced: 2, constraintErrors: 2 })
  expect(blockerSummary(approvalBlockers({ issues: [LEANING], unplacedPackages: [], stale: false }))).toStrictEqual({
    stale: false, unplaced: 0, constraintErrors: 0,
  })
})

test('stops arriving after their deadline need a confirmation before approval; stops close to the deadline are only listed (D-80)', () => {
  type Stop = { stopId: string; deadlineStatus?: 'OK' | 'AT_RISK' | 'MISSED' }
  const onTime: Stop = { stopId: 'STOP-01', deadlineStatus: 'OK' }
  const close: Stop = { stopId: 'STOP-02', deadlineStatus: 'AT_RISK' }
  const late: Stop = { stopId: 'STOP-03', deadlineStatus: 'MISSED' }
  const noDeadline: Stop = { stopId: 'STOP-04' }
  expect(deadlineReview([onTime, close, late, noDeadline])).toStrictEqual({ missed: [late], atRisk: [close], onTime: [onTime], needsConfirmation: true })
  expect(deadlineReview([onTime, close, noDeadline])).toStrictEqual({ missed: [], atRisk: [close], onTime: [onTime], needsConfirmation: false })
  expect(deadlineReview([])).toStrictEqual({ missed: [], atRisk: [], onTime: [], needsConfirmation: false })
})
