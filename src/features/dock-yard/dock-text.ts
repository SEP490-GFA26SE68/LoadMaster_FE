import type { Formatter } from '@/lib/format'
import type { TFunction } from '@/lib/i18n'
import type { TripSubStatus } from '@/types/trip'
import type { DaySummary } from './dock-model'
import type { NextStep } from './dock-next-step'
import type { BayAttention, DockBay, RoadStop } from './dock-types'

/** Chữ của Sân kho dựng từ mã và số của `DockBay`. Thuần; màu và bố cục ở component. */

/** "12 chuyến · 3 đang xếp · 2 đang chạy": phần bằng 0 thì bỏ. */
export function summaryText(summary: DaySummary, t: TFunction): string {
  if (summary.total === 0) return t('dockYard.summary.none')
  const parts = (['loading', 'inTransit', 'delivered', 'attention'] as const)
    .filter((key) => summary[key] > 0)
    .map((key) => t(`dockYard.summary.${key}`, { count: summary[key] }))
  return [t('dockYard.summary.total', { count: summary.total }), ...parts].join(' · ')
}

export const stopName = (stop: RoadStop, t: TFunction) => t('common.stopWithName', { number: stop.number, name: stop.name })

/** Câu đứng ngay trên nút chính. */
export const stepText = ({ reason, stop = 0 }: NextStep, t: TFunction) =>
  reason === 'atStop' ? t('dockYard.reasons.atStop', { number: stop }) : t(`dockYard.reasons.${reason}`)

/** "4 điểm giao · 132 kiện" */
export const sizeText = (bay: DockBay, t: TFunction) =>
  t('dockYard.bay.size', { stops: t('trips.list.stops', { count: bay.stopCount }), packages: t('common.packageCount', { count: bay.packageCount }) })

export function attentionText(attention: BayAttention, t: TFunction): string {
  switch (attention.kind) {
    case 'replan':
      return t(`dockYard.attention.replan.${attention.reason}`)
    case 'late':
      return t(`dockYard.attention.late.${attention.level}`)
    case 'shortage':
      return t('dockYard.attention.shortage', { count: attention.count })
    case 'incident':
      return t('dockYard.attention.incident', { count: attention.count })
    case 'stale':
      return t('dockYard.attention.stale')
  }
}

const SAID_BY: Partial<Record<BayAttention['kind'], TripSubStatus['kind']>> = { stale: 'stale', shortage: 'shortage', late: 'lateStops' }

/** Điều cần chú ý mà dòng phụ cạnh trạng thái chưa nói; nói rồi thì không lặp lại. */
export function unsaidAttention({ attention, subs }: DockBay): BayAttention | null {
  if (!attention) return null
  const said = SAID_BY[attention.kind]
  return said !== undefined && subs.some((sub) => sub.kind === said) ? null : attention
}

export type BayProgress = { readonly percent: number; readonly text: string; /** Dòng phụ đã in cùng số. */ readonly said: boolean }

/** Làm tròn xuống: còn một kiện chưa xếp thì thước đo chưa đầy. */
const percentOf = (done: number, total: number) => Math.floor((done / total) * 100)

/** Tiến độ của việc đang làm ở cửa: soạn, xếp, hoặc số điểm đã giao. Không có số thì `null`. */
export function bayProgress(bay: DockBay, t: TFunction, format: Formatter): BayProgress | null {
  const counts = (done: number, total: number) => ({ done: format.integer(done), total: format.integer(total) })
  if (bay.work) {
    const { step, done, total } = bay.work
    return { percent: percentOf(done, total), text: t(`dockYard.progress.${step}`, counts(done, total)), said: bay.subs.some((sub) => sub.kind === step) }
  }
  if (bay.road && bay.road.total > 0) {
    const { done, total } = bay.road
    return { percent: percentOf(done, total), text: t('dockYard.progress.delivered', counts(done, total)), said: false }
  }
  return null
}
