import type { Formatter } from '@/lib/format'
import type { MessageKey, useT } from '@/lib/i18n'
import { formatRoundedDuration } from '../operations/handling-format'
import { packagesLeft, totalPackages } from './drive-progress'
import type { DriveDistance, DriveRoute } from './drive-route'
import type { DrivePhase, DriveSnapshot, DriveStop } from './drive-types'

type Translate = ReturnType<typeof useT>

const ROLLING: ReadonlySet<DrivePhase> = new Set<DrivePhase>(['shut', 'depart', 'cruise', 'corner', 'straight', 'brake'])

/** Xe đang trên đường tới điểm kế (kể cả lúc đóng cửa và rời chỗ). */
export const isRolling = (phase: DrivePhase): boolean => ROLLING.has(phase)

/** Xe đang làm gì, trên thanh chạy. Khúc cua và cú phanh là phép thử, nên hai pha đó là câu "Nếu …". */
export function phaseSentence(t: Translate, { phase, stopIndex, unloaded }: DriveSnapshot, stops: readonly DriveStop[]): string {
  const stop = stops[stopIndex]
  if (phase === 'finish' || !stop) return t('plannerDrive.phase.done')
  if (phase === 'corner') return t('plannerDrive.phase.corner')
  if (phase === 'brake') return t('plannerDrive.phase.brake')
  if (phase === 'restore') return t('plannerDrive.phase.restore', { count: stop.movedIds.length })
  if (!isRolling(phase)) return t('plannerDrive.phase.unload', { done: unloaded, total: stop.order.length })
  if (stopIndex === 0 && (phase === 'shut' || phase === 'depart')) return t('plannerDrive.phase.depart')
  return t('plannerDrive.phase.toStop', { number: stop.stopNumber, name: stop.stopName })
}

/** Câu đọc cho người dùng trình đọc màn hình: chỉ đổi khi xe rời kho, tới điểm, rời điểm và giao xong. */
export function announcement(t: Translate, snapshot: DriveSnapshot, stops: readonly DriveStop[]): string {
  const { status, phase, stopIndex } = snapshot
  const stop = stops[stopIndex]
  if (status === 'preparing') return t('plannerDrive.preparing')
  if (phase === 'finish' || !stop || (phase === 'settle' && stopIndex === stops.length - 1)) return t('plannerDrive.announce.done', { count: stops.length })
  if (isRolling(phase) && stopIndex === 0) return t('plannerDrive.announce.depart', { count: totalPackages(stops), number: stop.stopNumber, name: stop.stopName })
  if (isRolling(phase) || phase === 'settle') return t('plannerDrive.announce.left', { count: packagesLeft(stops, snapshot) })
  return t('plannerDrive.announce.arrive', { number: stop.stopNumber, name: stop.stopName, count: stop.order.length })
}

const NO_DISTANCE = {
  loading: 'plannerDrive.computing', missing: 'plannerDrive.noRoute', mismatch: 'plannerDrive.routeMismatch', error: 'plannerDrive.routeError',
} as const satisfies Record<Exclude<DriveRoute['status'], 'ready'>, MessageKey>

type DistanceFormat = Pick<Formatter, 'integer' | 'decimal'>

/** "30,4 km · thời gian chạy 37 phút". */
export function legText({ km, seconds }: DriveDistance, t: Translate, format: DistanceFormat): string {
  return t('plannerDrive.leg', { km: format.decimal(km), duration: formatRoundedDuration(seconds, t, format) })
}

/** Quãng đường và thời gian chạy của một chặng theo tuyến của chuyến; chuyến không có tuyến dùng được thì là câu nói vì sao. */
export function distanceText(route: DriveRoute, index: number, t: Translate, format: DistanceFormat): string {
  if (route.status !== 'ready') return t(NO_DISTANCE[route.status])
  const leg = route.legs[index]
  return leg ? legText(leg, t, format) : t(NO_DISTANCE.mismatch)
}
