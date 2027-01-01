import { beforeEach, describe, expect, it, vi } from 'vitest'
import { envelope, stubBackend, type FakeCall } from '@/test/fake-backend'
import { fetchNearestYardDay, fetchYardTrip, fetchYardTrips, fetchYardWarehouse } from './dock-yard-api'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips', 'warehouse']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips' || feature === 'warehouse',
}))

const row = (id: number, status: string, departureTime: string) => ({
  id, tripCode: `TRIP-2027-${id}`, tripName: `Chuyến ${id}`, status, departureTime, vehicleId: 3, vehicleName: 'Isuzu NQR75', licensePlate: '51C-123.45',
  driverId: 7, driverName: 'Lê Văn Tài', stopCount: 2, packageCount: 40, hasActiveRoutePlan: true,
})
const listed = (data: unknown[], last = true, totalPages = 1) => ({ body: { success: true, data, page: 0, size: 100, totalElements: data.length, totalPages, last } })

beforeEach(() => {
  vi.unstubAllGlobals()
})

describe('fetchYardTrips (máy chủ)', () => {
  it('chỉ hỏi chuyến của đúng ngày đang xem khi đó không phải hôm nay', async () => {
    const { calls } = stubBackend({ 'GET /api/trips': listed([row(1, 'PLANNED', '2027-01-04T08:00:00')]) })
    const trips = await fetchYardTrips('2027-01-04', '2027-01-01')
    expect(trips.map(({ code, serverId, departureAt }) => [code, serverId, departureAt])).toEqual([['TRIP-2027-1', '1', '2027-01-04T01:00:00.000Z']])
    expect(calls).toHaveLength(1)
    expect(calls[0]?.query).toMatchObject({ fromDate: '2027-01-04', toDate: '2027-01-04', page: '0' })
    expect(calls[0]?.query).not.toHaveProperty('status')
  })

  it('xem hôm nay thì thêm chuyến đang xếp và đang chạy của ngày khác, mỗi chuyến một lần', async () => {
    const answers: Record<string, ReturnType<typeof listed>> = {
      LOADING: listed([row(1, 'LOADING', '2027-01-01T08:00:00')]),
      IN_TRANSIT: listed([row(2, 'IN_TRANSIT', '2026-12-31T20:00:00')]),
    }
    const { calls } = stubBackend({
      'GET /api/trips': (call: FakeCall) => answers[call.query.status ?? ''] ?? listed([row(1, 'LOADING', '2027-01-01T08:00:00')]),
    })
    const trips = await fetchYardTrips('2027-01-01', '2027-01-01')
    expect(trips.map((trip) => trip.code).toSorted()).toEqual(['TRIP-2027-1', 'TRIP-2027-2'])
    expect(calls).toHaveLength(3)
  })

  it('đọc hết các trang của ngày đó', async () => {
    stubBackend({
      'GET /api/trips': (call: FakeCall) => (call.query.page === '0'
        ? listed([row(1, 'PLANNED', '2027-01-04T08:00:00')], false, 2)
        : listed([row(2, 'PLANNED', '2027-01-04T09:00:00')], true, 2)),
    })
    expect(await fetchYardTrips('2027-01-04', '2027-01-01')).toHaveLength(2)
  })

  it('danh sách dài quá trần thì báo lỗi, không cắt im lặng', async () => {
    stubBackend({ 'GET /api/trips': () => listed([row(1, 'PLANNED', '2027-01-04T08:00:00')], false, 999) })
    await expect(fetchYardTrips('2027-01-04', '2027-01-01')).rejects.toMatchObject({ code: 'DATASET_INCOMPLETE' })
  })
})

describe('fetchNearestYardDay (máy chủ)', () => {
  it('hỏi hai phía của ngày trống và bỏ chuyến đã huỷ', async () => {
    const { calls } = stubBackend({
      'GET /api/trips': (call: FakeCall) => (call.query.toDate
        ? listed([row(5, 'DELIVERED', '2026-12-28T08:00:00')])
        : listed([row(6, 'CANCELLED', '2027-01-03T08:00:00'), row(7, 'DRAFT', '2027-01-05T08:00:00')])),
    })
    expect(await fetchNearestYardDay('2027-01-02')).toBe('2027-01-05')
    expect(calls.map(({ query }) => [query.fromDate, query.toDate, query.sortDir]).toSorted()).toEqual([
      ['2027-01-03', undefined, 'asc'],
      [undefined, '2027-01-01', 'desc'],
    ].toSorted())
  })
})

describe('fetchYardTrip (máy chủ)', () => {
  it('tìm đúng mã, không phân biệt hoa thường, không nhận mã gần giống', async () => {
    stubBackend({ 'GET /api/trips': listed([row(11, 'PLANNED', '2027-01-04T08:00:00'), row(1, 'PLANNED', '2027-01-04T08:00:00')]) })
    expect((await fetchYardTrip('trip-2027-1'))?.code).toBe('TRIP-2027-1')
    expect(await fetchYardTrip('TRIP-2027-9')).toBeNull()
  })
})

describe('fetchYardWarehouse (máy chủ)', () => {
  it('đọc tiến độ của kho theo mã chuyến', async () => {
    stubBackend({
      'GET /api/warehouse/tasks': { body: envelope([{
        tripId: 1, tripCode: 'TRIP-2027-1', tripName: 'Chuyến 1', status: 'LOADING', departureTime: '2027-01-01T08:00:00', vehicleInfo: 'Isuzu', loadPlanId: 4,
        totalPackages: 40, executionId: 9, executionStatus: 'IN_PROGRESS', stagedPackages: 40, loadedPackages: 12,
      }]) },
    })
    const [fact] = await fetchYardWarehouse()
    expect(fact).toEqual({ code: 'TRIP-2027-1', stage: 'working', staged: 40, loaded: 12, total: 40, shortages: 0, replanReason: null })
  })
})
