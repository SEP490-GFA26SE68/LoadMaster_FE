import type { Dictionary } from '../types'
import type { runs as source } from '../vi/runs'

export const runs = {
  title: 'Optimization runs',
  algorithm: 'Algorithm',
  objectives: {
    GON_NHAT: 'Most compact',
    GOM_DIEM_GIAO: 'Grouped by stop',
    VUNG_NHAT: 'Most stable',
  },
  algorithms: {
    EP_DBLF: 'EP + DBLF (mock)',
  },
  status: {
    COMPLETED: 'Has a result',
    FAILED: 'No result',
  },
  failures: {
    REQUEST_REJECTED: 'The request was rejected',
    SERVICE_UNAVAILABLE: 'The optimization service did not respond',
  },
  count: { one: '{count} run', other: '{count} runs' },
  empty: 'This trip has not been optimized yet.',
  columns: {
    at: 'Time',
    runner: 'Run by',
    choice: 'Settings',
    status: 'Result',
    plan: 'Plans',
    approval: 'Approval',
  },
  approval: {
    approved: 'Approved',
    pending: 'Awaiting approval',
  },
  approvedPlans: 'Plan {labels}',
  limitSeconds: '{seconds} s',
  pinned: { one: 'Kept {count} pinned package', other: 'Kept {count} pinned packages' },
  seed: 'seed {seed}',
  noValue: '—',
  planAllPlaced: 'all placed',
  planUnplaced: { one: '{count} not placed', other: '{count} not placed' },
  openPlan: 'Open plan {revision} in the Planner',
  compare: 'Compare',
  openCompare: 'Compare the plans of run {run}',
} satisfies Dictionary<typeof source>
