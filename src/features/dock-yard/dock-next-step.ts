import type { Permission } from '@/features/auth/permissions'
import type { DockBay } from './dock-types'

/**
 * Bước tiếp theo của một cửa: đúng một lối đi, chọn theo trạng thái của chuyến và quyền của người xem. Sân kho chỉ dẫn đường — mọi lệnh ghi
 * nằm ở màn được mở. Trả mã và đường dẫn, component dịch.
 */
export type StepAction = 'detail' | 'optimize' | 'compare' | 'planner' | 'monitoring' | 'report'

export type StepReason =
  | 'noStops' | 'routeMissing'
  | 'planMissing' | 'planStale' | 'replan' | 'planReady' | 'planApproved' | 'planUnknown'
  | 'staging' | 'loading' | 'shortage' | 'loaded'
  | 'onRoad' | 'atStop' | 'allStopsDone' | 'delivered'

export type NextStep = {
  readonly action: StepAction
  readonly reason: StepReason
  readonly to: string
  /** Số điểm xe đang đứng; chỉ đi cùng `atStop`. */
  readonly stop?: number
}

type Step = Omit<NextStep, 'to'>

export type StepAccess = {
  readonly can: (permission: Permission) => boolean
  /** Giám sát đọc cùng nguồn với chuyến: mã chuyến của sân mở được ở đó. */
  readonly monitoring: boolean
}

export const tripPath = (code: string) => `/chuyen/${encodeURIComponent(code)}`

const PATHS: Readonly<Record<StepAction, (code: string) => string>> = {
  detail: tripPath,
  optimize: (code) => `${tripPath(code)}/toi-uu`,
  compare: (code) => `${tripPath(code)}/so-sanh`,
  planner: (code) => `${tripPath(code)}/phuong-an`,
  monitoring: (code) => `/giam-sat?chuyen=${encodeURIComponent(code)}`,
  report: (code) => `${tripPath(code)}/bao-cao`,
}

function plannedStep(bay: DockBay, { can }: StepAccess): Step {
  const rerun: StepAction = can('optimization.run') ? 'optimize' : 'detail'
  const open = (action: StepAction): StepAction => (can('plans.view') ? action : 'detail')
  if (bay.attention?.kind === 'replan') return { action: rerun, reason: 'replan' }
  switch (bay.plan) {
    case 'none':
      return { action: rerun, reason: 'planMissing' }
    case 'stale':
      return { action: rerun, reason: 'planStale' }
    case 'ready':
      return { action: open('compare'), reason: 'planReady' }
    case 'approved':
      return { action: open('planner'), reason: 'planApproved' }
    case null:
      return { action: 'detail', reason: 'planUnknown' }
  }
}

/** Xe đã tới điểm mà tài xế chưa hoàn tất thì chuyến đang chờ ở điểm đó, không phải đang trên đường. */
function roadReason({ road }: DockBay): Pick<Step, 'reason' | 'stop'> {
  if (!road || road.total === 0) return { reason: 'onRoad' }
  if (!road.next) return { reason: 'allStopsDone' }
  return road.next.arrived ? { reason: 'atStop', stop: road.next.number } : { reason: 'onRoad' }
}

function stepOf(bay: DockBay, access: StepAccess): Step {
  switch (bay.state) {
    case 'draft':
      return { action: 'detail', reason: bay.stopCount === 0 ? 'noStops' : 'routeMissing' }
    case 'planned':
      return plannedStep(bay, access)
    case 'staging':
    case 'loading':
      return { action: 'detail', reason: bay.attention?.kind === 'shortage' ? 'shortage' : bay.state }
    case 'loaded':
      return { action: 'detail', reason: 'loaded' }
    case 'inTransit':
      return { action: access.monitoring && access.can('monitoring.view') ? 'monitoring' : 'detail', ...roadReason(bay) }
    case 'delivered':
      return { action: 'report', reason: 'delivered' }
  }
}

/** `runId`: lần tối ưu đang dùng của chuyến, khi đã đọc phương án — So sánh mở đúng lần đó. */
export function nextStep(bay: DockBay, access: StepAccess, runId: string | null = null): NextStep {
  const step = stepOf(bay, access)
  const run = step.action === 'compare' && runId !== null ? `?lan-chay=${encodeURIComponent(runId)}` : ''
  return { ...step, to: PATHS[step.action](bay.code) + run }
}
