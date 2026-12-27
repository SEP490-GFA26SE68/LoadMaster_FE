import { put, type DbContext } from './db-context'
import type { Review1Db } from './db-api-review1'
import { syncTripPool } from './db-trip-packages'
import { MockDbError } from './errors'
import { isStale } from './revisions'
import { assertRole } from './session-role'
import { isFullStopOrder, optimizedStopOrder, reorderStops, stopsWithoutCoordinates, withFreshRoute } from './trip-route'
import type { RouteStopEta, StopOrderResult, TripRoutePlan } from './source-types'
import type { Trip } from './types'

type RouteMethods = Pick<Review1Db, 'optimizeTripRoute' | 'confirmStopOrder' | 'getTripEta'>

/** Một điểm của tuyến: số điểm (1-based), giờ đến dự kiến, hạn và mức hạn (`GET /api/trips/{id}/eta`). */
export type TripEtaStop = RouteStopEta & { number: number; deadline?: string }

export type TripEta = Omit<TripRoutePlan, 'stops'> & { stops: TripEtaStop[] }

/**
 * Chuyến sau khi thứ tự điểm giao được chốt là `stopIds` (gồm đúng các điểm của chuyến): điểm xếp lại, dòng kiện đánh số lại, ghi
 * `stopOrder` — chuyến thành Đã lập kế hoạch (PRD v2 mục 7.1) — và tính tuyến cho đúng thứ tự đó khi mọi điểm có toạ độ. Thứ tự đổi
 * thì `inputVersion` tăng, phương án 3D đang có thành lỗi thời (D-31).
 */
function confirmed(ctx: DbContext, { routePlan: _previous, ...trip }: Trip, stopIds: readonly string[]): { trip: Trip; changed: boolean } {
  const { stops, packages, changed } = reorderStops(trip.stops, trip.packages, stopIds)
  const stopOrder = { stopIds: [...stopIds], confirmedAt: ctx.nowIso(), confirmedBy: ctx.state.session.userId }
  const next: Trip = { ...trip, stops: [...stops], packages: [...packages], inputVersion: trip.inputVersion + (changed ? 1 : 0), stopOrder }
  return { trip: withFreshRoute(next), changed }
}

/** Phần tuyến của sự kiện nhật ký; không có tuyến thì không có số nào. */
function routeParams(plan: TripRoutePlan | undefined): Record<string, number> {
  return plan ? { totalKm: plan.totalKm, totalMinutes: plan.totalMinutes, lateStops: plan.missedStopIds.length } : {}
}

function stopOrderResult(trip: Trip, change: Pick<StopOrderResult, 'orderChanged' | 'loadPlansMarkedStale'>): StopOrderResult {
  const etas = new Map(trip.routePlan?.stops.map((stop) => [stop.stopId, stop.eta]))
  return {
    tripId: trip.id,
    status: 'PLANNED',
    ...change,
    routeAvailable: trip.routePlan !== undefined,
    stops: trip.stops.map((stop, index) => ({ stopId: stop.id, number: index + 1, plannedArrival: etas.get(stop.id) ?? null })),
    warnings: trip.routePlan ? [] : ['MISSING_STOP_COORDINATES'],
  }
}

/**
 * Thứ tự điểm giao và tuyến của chuyến còn lập kế hoạch. Tối ưu tuyến (FE-4b-09, D-76; mock `@/domain/routing`, không tốn credit) cần ít
 * nhất một điểm giao (`ROUTE_STOPS_REQUIRED`) và mọi điểm có toạ độ (`MISSING_STOP_COORDINATES` chỉ đúng điểm thiếu); chốt thứ tự thì
 * không — điểm chưa có toạ độ chỉ làm chuyến không có giờ đến dự kiến.
 */
export function routeMethods(ctx: DbContext): RouteMethods {
  const { trips, revisions } = ctx.state
  return {
    optimizeTripRoute: (tripId) =>
      ctx.respond(() => {
        const trip = ctx.scope.trips.own(tripId)
        if (trip.phase !== 'planning') throw new MockDbError('TRIP_LOCKED', { tripId, phase: trip.phase })
        if (trip.stops.length === 0) throw new MockDbError('ROUTE_STOPS_REQUIRED', { tripId })
        const missing = stopsWithoutCoordinates(trip.stops)
        if (missing.length > 0) {
          throw new MockDbError('MISSING_STOP_COORDINATES', { tripId, stopIds: missing.map((stop) => stop.stopId), stopNumbers: missing.map((stop) => stop.number) })
        }
        const next = confirmed(ctx, trip, optimizedStopOrder(trip))
        const stored = put(trips, next.trip)
        // Dòng kiện đã đánh số lại: kiện kho kiện của chuyến đồng bộ theo điểm giao của dòng (FE-3b-07)
        if (next.changed) syncTripPool(ctx, stored)
        ctx.log('trip.routeOptimized', { type: 'trip', id: tripId }, { stops: stored.stops.length, ...routeParams(stored.routePlan) })
        return stored
      }),
    confirmStopOrder: (tripId, stopIds) =>
      ctx.respond(() => {
        const trip = ctx.scope.trips.own(tripId)
        assertRole(ctx, 'dispatcher')
        if (trip.phase !== 'planning') throw new MockDbError('TRIP_LOCKED', { tripId, phase: trip.phase })
        if (!isFullStopOrder(trip.stops, stopIds)) throw new MockDbError('STOP_ORDER_INVALID', { tripId })
        const next = confirmed(ctx, trip, stopIds)
        // Chốt lại đúng thứ tự đã chốt: tuyến đang có vẫn là của thứ tự này (`withFreshRoute`), không ghi gì
        if (!next.changed && trip.stopOrder) return stopOrderResult(trip, { orderChanged: false, loadPlansMarkedStale: false })
        const loadPlansMarkedStale = next.changed && [...revisions.values()].some((revision) => revision.tripId === tripId && !isStale(revision, trip))
        const stored = put(trips, next.trip)
        if (next.changed) syncTripPool(ctx, stored)
        ctx.log('trip.stopOrderConfirmed', { type: 'trip', id: tripId }, { stops: stored.stops.length, ...routeParams(stored.routePlan) })
        return stopOrderResult(stored, { orderChanged: next.changed, loadPlansMarkedStale })
      }),
    getTripEta: (tripId) =>
      ctx.respond(() => {
        const trip = ctx.scope.trips.read(tripId)
        if (!trip.routePlan) return null
        const stopById = new Map(trip.stops.map((stop, index) => [stop.id, { number: index + 1, deadline: stop.deadline }]))
        const { stops, ...plan } = trip.routePlan
        return {
          ...plan,
          stops: stops.map((eta) => {
            const stop = stopById.get(eta.stopId)
            return { ...eta, number: stop?.number ?? 0, ...(stop?.deadline === undefined ? {} : { deadline: stop.deadline }) }
          }),
        }
      }),
  }
}
