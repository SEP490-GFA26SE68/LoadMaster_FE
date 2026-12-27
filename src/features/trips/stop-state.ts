import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'
import type { RouteStopEta } from '@/lib/mock-db'

/** Giờ đến của một điểm trên sơ đồ tuyến; `arrived` khi xe đã đứng ở điểm (FE-6-09). */
export type StopEta = RouteStopEta & { readonly arrived?: boolean }

/** Trạng thái giao của một điểm khi chuyến đang giao / đã hoàn thành (LM-097). */
export type StopState =
  | { kind: 'done'; at: string; issues: number }
  | { kind: 'current'; unloaded: number; issues: number }
  | { kind: 'pending'; issues: number }

export function stateLabel(state: StopState, t: TFunction, format: Formatter): string {
  if (state.kind === 'done') return t('trips.route.stateA11y.done', { time: format.time(state.at) })
  return state.kind === 'current' ? t('trips.route.stateA11y.current') : t('trips.route.stateA11y.pending')
}
