import { expect, test } from 'vitest'
import { runsOf } from './BackendRoutePlansCard'
import type { BackendRoutePlanSummary } from './trips-backend-api'

function plan(id: number, runId: string | null, label: string | null): BackendRoutePlanSummary {
  return {
    id, tripId: 1, planVersion: id, totalDistanceMeters: 1000, totalDurationSeconds: 120, isActive: false,
    runId, candidateLabel: label, objective: 'SHORTEST', approved: false, orderedStops: [1, 2],
    deadlineMissedCount: 0, createdAt: '2026-11-28T08:00:00',
  }
}

test('groups route candidates by run and sorts A · B · C', () => {
  const runs = runsOf([
    plan(3, 'run-2', 'C'),
    plan(1, 'run-2', 'A'),
    plan(2, 'run-2', 'B'),
    plan(9, 'run-1', 'A'),
  ])
  expect(runs.map((run) => run.runId)).toEqual(['run-1', 'run-2'])
  expect(runs[1]?.plans.map((item) => item.candidateLabel)).toEqual(['A', 'B', 'C'])
})
