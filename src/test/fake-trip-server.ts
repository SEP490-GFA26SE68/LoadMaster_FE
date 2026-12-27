import { envelope, stubBackend, type FakeCall, type FakeReply, type FakeRoutes } from './fake-backend'

/**
 * Máy chủ giả **có trạng thái** cho chuyến số 5: nhớ thứ tự điểm giao, tuyến đang dùng, ba đề xuất tuyến và phương án xếp hàng, xử lý
 * `confirm-stop-order` và `approve` đúng hợp đồng — để test thấy cả lần đọc lại sau mỗi lệnh. Xe rời kho 08:00 giờ Việt Nam ngày
 * 05/01/2027 và tới mỗi điểm sau nửa giờ, nên giờ đến của một điểm chỉ phụ thuộc chỗ của nó trong thứ tự.
 */
export type FakeStop = { readonly id: number; readonly name: string; readonly located?: boolean; readonly deadline?: string }

/** Ba điểm nhập theo thứ tự 3, 1, 2. */
export const THREE_STOPS: readonly FakeStop[] = [{ id: 31, name: 'Điểm 3' }, { id: 12, name: 'Điểm 1' }, { id: 27, name: 'Điểm 2' }]

type Options = {
  status?: 'DRAFT' | 'PLANNED' | 'LOADING' | 'IN_TRANSIT'
  stops?: readonly FakeStop[]
  /** Kho xuất phát có toạ độ. */
  depotLocated?: boolean
  /** Chuyến đang có một phương án xếp hàng còn hiệu lực. */
  loadPlan?: boolean
  /** Dịch vụ bản đồ có trả lời. */
  maps?: boolean
  /** Thứ tự đang lưu đã có tuyến. */
  routed?: boolean
  /** Thứ tự điểm của ba đề xuất A · B · C; máy chủ chỉ có chúng sau khi tối ưu tuyến, trừ khi `proposed`. */
  proposals?: readonly (readonly number[])[]
  proposed?: boolean
  /** Thay phản hồi của lệnh chốt (lỗi, mã cảnh báo lạ). */
  confirm?: (call: FakeCall) => FakeReply | undefined
}

const TRIP = {
  id: 5, tripCode: 'TRIP-0005', tripName: 'Biên Hoà – Thủ Đức', companyId: 1, vehicleId: 3, vehicleName: 'Isuzu 3,5 tấn', licensePlate: '51C-000.05',
  driverId: 9, driverName: 'Tài xế mẫu', createdByDispatcherId: 2, departureTime: '2027-01-05T08:00:00', originName: 'Kho Long Bình',
  originAddress: 'Long Bình', createdAt: '2027-01-04T08:00:00', packageCount: 6,
}
const LABELS = ['A', 'B', 'C'] as const
const OBJECTIVES = ['SHORTEST', 'AVOID_CONGESTION', 'DEADLINE_FIRST'] as const

const failure = (status: number, code: string): FakeReply => ({ status, body: { success: false, code, message: `thông điệp thô ${code}` } })
const paged = (rows: readonly unknown[]) => ({ success: true, data: rows, page: 0, size: 100, totalElements: rows.length, totalPages: 1, last: true })
/** Giờ đến của điểm đứng thứ `index` (từ 0): 08:30, 09:00, 09:30… */
const arrivalAt = (index: number) => `2027-01-05T${String(8 + Math.floor((index + 1) / 2)).padStart(2, '0')}:${index % 2 === 0 ? '30' : '00'}:00`

export function fakeTripServer({
  status = 'DRAFT', stops = THREE_STOPS, depotLocated = true, loadPlan = false, maps = true, routed = false, proposals = [], proposed = false, confirm,
}: Options = {}, more: FakeRoutes = {}) {
  const state = { status: status as string, order: stops.map(({ id }) => id), routed, loadPlan, proposed, approved: null as number | null, unreadable: false, plansUnreadable: false }
  const byId = new Map(stops.map((stop) => [stop.id, stop]))
  const located = () => depotLocated && stops.every((stop) => stop.located !== false)

  /** Lưu thứ tự, trả `[thứ tự có đổi, có phương án vừa lỗi thời]`. */
  const save = (order: readonly number[]): [boolean, boolean] => {
    const changed = order.some((id, index) => id !== state.order[index])
    const staled = changed && state.loadPlan
    state.order = [...order]
    if (changed) { state.loadPlan = false; state.routed = false; state.approved = null }
    if (state.status === 'DRAFT') state.status = 'PLANNED'
    return [changed, staled]
  }

  /** Lời từ chối chung của lệnh chốt và lệnh duyệt tuyến: phải đủ đúng các điểm của chuyến, và chuyến còn sửa được. */
  const refusal = (order: readonly number[]): FakeReply | undefined => {
    if (order.length !== state.order.length || !state.order.every((id) => order.includes(id))) return failure(400, 'STOP_ORDER_INVALID')
    if (state.status !== 'DRAFT' && state.status !== 'PLANNED') return failure(409, 'TRIP_NOT_EDITABLE')
    return undefined
  }

  const confirmed = (call: FakeCall): FakeReply => {
    const replaced = confirm?.(call)
    if (replaced !== undefined) return replaced
    const { stopIds } = call.body as { stopIds: number[] }
    const refused = refusal(stopIds)
    if (refused) return refused
    const [orderChanged, loadPlansMarkedStale] = save(stopIds)
    if (located() && maps) state.routed = true
    return { body: envelope({
      tripId: 5, status: 'PLANNED', orderChanged, loadPlansMarkedStale, routeAvailable: state.routed,
      stops: state.order.map((stopId, index) => ({ stopId, stopSequence: index + 1, plannedArrival: state.routed ? arrivalAt(index) : null })),
      warnings: state.routed ? [] : [located() ? 'ROUTE_SERVICE_UNAVAILABLE' : 'MISSING_STOP_COORDINATES'],
    }) }
  }

  const trip = () => ({
    ...TRIP, status: state.status, stopCount: stops.length, hasActiveRoutePlan: state.routed,
    originLatitude: depotLocated ? 10.93 : null, originLongitude: depotLocated ? 106.87 : null,
  })
  const routes: FakeRoutes = {
    'GET /api/trips/5': () => ({ body: envelope(trip()) }),
    'GET /api/trips/5/detail': () => (state.unreadable ? { status: 503, body: {} } : { body: envelope({
      trip: trip(),
      stops: state.order.map((id, index) => {
        const stop = byId.get(id)!
        return {
          id, tripId: 5, deliveryRequirementId: id, stopSequence: index + 1, stopName: stop.name, address: `Đường ${stop.name}`,
          latitude: stop.located === false ? null : 10.8 + id / 1000, longitude: stop.located === false ? null : 106.7, status: 'PENDING',
          plannedArrival: state.routed ? arrivalAt(index) : null, actualArrival: null, deadline: stop.deadline ?? null,
        }
      }),
    }) }),
    'GET /api/trips/5/route-plans/active': () => (state.routed
      ? { body: envelope({ id: 900, totalDistanceMeters: 42_000, totalDurationSeconds: 5400, legs: [] }) }
      : failure(404, 'ROUTE_PLAN_NOT_FOUND')),
    'GET /api/trips/5/route-plans': () => ({ body: paged([
      // Tuyến máy chủ tính cho thứ tự tự chốt cũng nằm trong danh sách này: không nhãn, không thuộc lần tối ưu nào
      ...(state.routed && state.approved === null ? [{
        id: 900, tripId: 5, planVersion: 9, totalDistanceMeters: 42_000, totalDurationSeconds: 5400, isActive: true,
        runId: null, candidateLabel: null, objective: null, approved: false, orderedStops: state.order,
        deadlineMissedCount: 0, createdAt: '2027-01-04T10:00:00',
      }] : []),
      ...(!state.proposed ? [] : proposals.map((orderedStops, index) => ({
        id: 70 + index, tripId: 5, planVersion: index + 1, totalDistanceMeters: 30_000 + index * 1000, totalDurationSeconds: 3600, isActive: state.approved === 70 + index,
        runId: 'run-1', candidateLabel: LABELS[index], objective: OBJECTIVES[index], approved: state.approved === 70 + index, orderedStops,
        deadlineMissedCount: 0, createdAt: '2027-01-04T09:00:00',
      }))),
    ]) }),
    'GET /api/trips/5/load-plans': () => (state.plansUnreadable ? { status: 503, body: {} } : { body: envelope({ tripId: 5, approvedPlanId: null, plans: !loadPlan ? [] : [{
      id: 12, tripId: 5, jobUuid: 'job-1', objective: 'GON_NHAT', candidateLabel: 'A', algorithmName: 'EP_DBLF', computationMs: 800,
      volumeUtilization: '0.5', weightUtilization: null, approved: false, approvedByName: null, stale: !state.loadPlan, placements: [], unplaced: [],
    }] }) }),
    'POST /api/trips/5/confirm-stop-order': confirmed,
    'POST /api/trips/5/optimize-route': () => { state.proposed = true; return { status: 202, body: envelope({ jobUuid: 'route-1', status: 'QUEUED' }) } },
    'GET /api/trips/route-optimization-jobs/route-1': { body: envelope({ jobUuid: 'route-1', status: 'COMPLETED', runId: 'run-1', failureCode: null, nextAttemptAt: null, attemptCount: 1 }) },
    ...Object.fromEntries(proposals.map((order, index) => [`POST /api/route-plans/${70 + index}/approve`, () => {
      const refused = refusal(order)
      if (refused) return refused
      save(order)
      // Duyệt tuyến luôn làm phương án xếp hàng lỗi thời, kể cả khi thứ tự giữ nguyên
      state.loadPlan = false
      state.approved = 70 + index
      state.routed = true
      return { body: envelope(null) }
    }])),
    ...more,
  }
  const { calls } = stubBackend(routes)
  return {
    state,
    calls,
    /** Thân của các lần gọi một lệnh. */
    sent: (path: string) => calls.filter((call) => call.method === 'POST' && call.path === path).map((call) => call.body),
  }
}
