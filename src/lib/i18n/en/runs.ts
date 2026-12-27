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
  /** Phần gập cuối thẻ lịch sử: thuật toán, giới hạn thời gian, seed và kiện ghim của từng lần chạy. */
  settings: 'Settings used',
  approval: { pending: 'Awaiting approval' },
  approvedPlans: 'Approved plan {labels}',
  limitSeconds: { one: '{count} second', other: '{count} seconds' },
  pinned: { one: 'Kept {count} pinned package', other: 'Kept {count} pinned packages' },
  seed: 'seed {seed}',
  noValue: '—',
  openPlan: 'Open plan {label} in the Planner',
  compare: 'Compare',
} satisfies Dictionary<typeof source>
