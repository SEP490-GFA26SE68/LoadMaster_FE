/**
 * Lớp dữ liệu của Sân kho. Trang chỉ đọc: không hàm nào ở đây ghi. Hàm → endpoint:
 *   fetchYardTrips       → GET /api/trips
 *   fetchNearestYardDay  → GET /api/trips
 *   fetchYardTrip        → GET /api/trips
 *   fetchYardWarehouse   → GET /api/warehouse/tasks
 * Giám sát đọc qua `fetchMonitoringBoard` và `listTripMonitoring` của màn Giám sát (`useDockYardQuery.ts`). Mọi lượt gọi mạng đi qua hàm
 * sẵn có của màn Chuyến hàng và màn Kho; ở đây chỉ chọn nguồn và đổi sang kiểu của Sân kho.
 */
import { fetchTrips, fetchTripsPage, type TripListParams } from '@/features/trips/trips-api'
import { fetchWarehouseTrips } from '@/features/warehouse/warehouse-api'
import { fetchServerWarehouseTrips } from '@/features/warehouse/warehouse-server-api'
import { ApiError } from '@/lib/api-client'
import { usesBackend } from '@/lib/backend-config'
import { addDays } from '@/lib/mock-db'
import { dockTripOf, serverWarehouseFact, warehouseFact } from './dock-facts'
import { nearestDayWithTrips } from './dock-model'
import type { DockTrip, WarehouseFact } from './dock-types'

const ON_BACKEND = usesBackend('trips')
const WAREHOUSE_ON_BACKEND = usesBackend('warehouse')

/** Kho và chuyến đọc cùng nguồn: mã chuyến của bên này có ở bên kia. Khác nguồn thì sân không hỏi kho. */
export const WAREHOUSE_READABLE = ON_BACKEND === WAREHOUSE_ON_BACKEND

const PAGE_SIZE = 100
/** Một ngày tới 1.000 chuyến; nhiều hơn là có gì đó sai, báo lỗi thay vì hiện thiếu. */
const MAX_PAGES = 10
/** Số chuyến đọc mỗi phía khi tìm ngày gần nhất: đủ để đi qua một cụm chuyến đã huỷ. */
const NEAREST_SIZE = 20

type DayFilter = Pick<TripListParams, 'fromDate' | 'toDate' | 'status'>

async function readAll(filter: DayFilter, signal?: AbortSignal): Promise<DockTrip[]> {
  const trips: DockTrip[] = []
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await fetchTripsPage({ ...filter, page, size: PAGE_SIZE, sortDir: 'asc' }, signal)
    trips.push(...result.data.map((row) => dockTripOf(row, true)))
    if (result.last) return trips
  }
  throw new ApiError('DATASET_INCOMPLETE', { params: { loadedCount: trips.length, maxPages: MAX_PAGES } })
}

const mockTrips = async () => (await fetchTrips()).map((row) => dockTripOf(row, false))

/** Các chuyến cần cho sân của một ngày. Hôm nay thì thêm chuyến đang xếp, đang chạy của mọi ngày — việc đó đang diễn ra ở sân. */
// GET /api/trips
export async function fetchYardTrips(day: string, today: string, signal?: AbortSignal): Promise<DockTrip[]> {
  if (!ON_BACKEND) return mockTrips()
  const ofDay: DayFilter = { fromDate: day, toDate: day }
  const filters: DayFilter[] = day === today ? [ofDay, { status: 'LOADING' }, { status: 'IN_TRANSIT' }] : [ofDay]
  const lists = await Promise.all(filters.map((filter) => readAll(filter, signal)))
  return [...new Map(lists.flat().map((trip) => [trip.code, trip])).values()]
}

/** Ngày gần ngày trống nhất còn chuyến chưa huỷ; `null` khi không thấy ngày nào. */
// GET /api/trips
export async function fetchNearestYardDay(day: string, signal?: AbortSignal): Promise<string | null> {
  if (!ON_BACKEND) return nearestDayWithTrips(day, await mockTrips())
  const sides = await Promise.all([
    fetchTripsPage({ page: 0, size: NEAREST_SIZE, sortDir: 'desc', toDate: addDays(day, -1) }, signal),
    fetchTripsPage({ page: 0, size: NEAREST_SIZE, sortDir: 'asc', fromDate: addDays(day, 1) }, signal),
  ])
  return nearestDayWithTrips(day, sides.flatMap(({ data }) => data.map((row) => dockTripOf(row, true))))
}

/** Một chuyến theo mã, khi liên kết trỏ tới chuyến không thuộc ngày đang xem; `null` khi không có. */
// GET /api/trips
export async function fetchYardTrip(code: string, signal?: AbortSignal): Promise<DockTrip | null> {
  const wanted = code.toLowerCase()
  const trips = ON_BACKEND
    ? (await fetchTripsPage({ page: 0, size: PAGE_SIZE, search: code }, signal)).data.map((row) => dockTripOf(row, true))
    : await mockTrips()
  return trips.find((trip) => trip.code.toLowerCase() === wanted) ?? null
}

/** Tiến độ kho của các chuyến chờ xếp, đang xếp, chờ xuất phát và chờ tối ưu lại. */
// GET /api/warehouse/tasks
export async function fetchYardWarehouse(): Promise<WarehouseFact[]> {
  if (WAREHOUSE_ON_BACKEND) return (await fetchServerWarehouseTrips()).map(serverWarehouseFact)
  return (await fetchWarehouseTrips()).map(warehouseFact)
}
