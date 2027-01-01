import { describe, expect, test } from 'vitest'
import { bayAttention, bayGroups, baysOfDay, bayState, cargoLevel, daySummary, nearestDayWithTrips, roadPosition, type DockTrip, type RoadFact, type RoadStop, type WarehouseFact } from './dock-model'

const TODAY = '2026-09-14'

function trip(code: string, patch: Partial<DockTrip> = {}): DockTrip {
  return {
    code,
    serverId: null,
    name: `Chuyến ${code}`,
    day: TODAY,
    departureAt: `${patch.day ?? TODAY}T01:00:00.000Z`,
    vehicleName: 'Hino 500 · 51C-123.45',
    driverName: 'Lê Văn Tài',
    stopCount: 4,
    packageCount: 132,
    status: 'PLANNED',
    sub: null,
    extraSub: null,
    plan: null,
    ...patch,
  }
}

function kho(code: string, patch: Partial<WarehouseFact> = {}): WarehouseFact {
  return { code, stage: 'working', staged: 0, loaded: 0, total: 10, shortages: 0, replanReason: null, ...patch }
}

function stop(number: number, patch: Partial<RoadStop> = {}): RoadStop {
  return { number, name: `Điểm ${number}`, done: false, arrived: false, arrivedAt: null, point: null, eta: null, level: null, ...patch }
}

function road(code: string, stops: RoadStop[], patch: Partial<RoadFact> = {}): RoadFact {
  return { code, depot: null, vehicle: null, stops, incidents: 0, isMockResult: false, ...patch }
}

const yard = (input: Partial<Parameters<typeof baysOfDay>[0]>) => baysOfDay({ day: TODAY, today: TODAY, trips: [], warehouse: [], road: [], ...input })
const codes = (input: Partial<Parameters<typeof baysOfDay>[0]>) => yard(input).map((bay) => bay.code)

describe('chuyến nào của ngày nào có cửa', () => {
  test('mỗi chuyến của ngày đang xem một cửa, sớm trước; chuyến ngày khác không có', () => {
    const trips = [
      trip('TRIP-C', { departureAt: `${TODAY}T09:00:00.000Z` }),
      trip('TRIP-A', { departureAt: `${TODAY}T00:30:00.000Z` }),
      trip('TRIP-B', { day: '2026-09-15' }),
    ]
    expect(codes({ trips })).toEqual(['TRIP-A', 'TRIP-C'])
  })

  test('chuyến đã huỷ không có cửa', () => {
    expect(codes({ trips: [trip('TRIP-A', { status: 'CANCELLED' }), trip('TRIP-B')] })).toEqual(['TRIP-B'])
  })

  test('xem hôm nay thì chuyến đang xếp, đang chạy của ngày khác vẫn có cửa và được đánh dấu', () => {
    const trips = [
      trip('TRIP-LOADING', { day: '2026-09-13', status: 'LOADING' }),
      trip('TRIP-ROAD', { day: '2026-09-12', status: 'IN_TRANSIT' }),
      trip('TRIP-DONE', { day: '2026-09-13', status: 'DELIVERED' }),
      trip('TRIP-PLAN', { day: '2026-09-15' }),
      trip('TRIP-TODAY'),
    ]
    expect(yard({ trips }).map((bay) => [bay.code, bay.otherDay])).toEqual([['TRIP-ROAD', true], ['TRIP-LOADING', true], ['TRIP-TODAY', false]])
  })

  test('xem ngày khác hôm nay thì chỉ có chuyến của đúng ngày đó', () => {
    const trips = [trip('TRIP-ROAD', { day: '2026-09-12', status: 'IN_TRANSIT' }), trip('TRIP-13', { day: '2026-09-13' })]
    expect(codes({ trips, day: '2026-09-13' })).toEqual(['TRIP-13'])
  })

  test('chuyến chưa có giờ xuất phát đứng cuối; cùng giờ thì theo mã', () => {
    expect(codes({ trips: [trip('TRIP-X', { departureAt: null }), trip('TRIP-B'), trip('TRIP-A')] })).toEqual(['TRIP-A', 'TRIP-B', 'TRIP-X'])
  })
})

describe('trạng thái cửa', () => {
  test('theo trạng thái chuyến khi không biết việc của kho', () => {
    expect(bayState('DRAFT', undefined)).toBe('draft')
    expect(bayState('PLANNED', undefined)).toBe('planned')
    expect(bayState('LOADING', undefined)).toBe('loading')
    expect(bayState('IN_TRANSIT', undefined)).toBe('inTransit')
    expect(bayState('DELIVERED', undefined)).toBe('delivered')
    expect(bayState('CANCELLED', undefined)).toBeNull()
  })

  test('chuyến đang xếp hàng: còn kiện chưa soạn là đang soạn, soạn đủ là đang xếp, kho báo xong là xếp xong', () => {
    expect(bayState('LOADING', kho('A', { staged: 3 }))).toBe('staging')
    expect(bayState('LOADING', kho('A', { staged: 10, loaded: 4 }))).toBe('loading')
    expect(bayState('LOADING', kho('A', { stage: 'loaded', staged: 10, loaded: 10 }))).toBe('loaded')
  })

  test('kho không trả số đã soạn thì chỉ nói đang xếp', () => {
    expect(bayState('LOADING', kho('A', { staged: null, loaded: null, total: null }))).toBe('loading')
  })

  test('chuyến đã rời kho thì việc của kho đọc trước đó không kéo nó về cửa', () => {
    expect(bayState('IN_TRANSIT', kho('A', { stage: 'loaded' }))).toBe('inTransit')
  })
})

describe('mức hàng trong thùng', () => {
  test('là số đã xếp trên tổng', () => {
    expect(cargoLevel('loading', kho('A', { staged: 10, loaded: 4 }))).toBe(0.4)
    expect(cargoLevel('loaded', kho('A', { stage: 'loaded', staged: 10, loaded: 9 }))).toBe(1)
  })

  test('chưa xếp kiện nào thì thùng trống', () => {
    expect(cargoLevel('planned', undefined)).toBe(0)
    expect(cargoLevel('staging', kho('A', { staged: 6 }))).toBe(0)
  })

  test('không biết thì null, không phải 0', () => {
    expect(cargoLevel('loading', undefined)).toBeNull()
    expect(cargoLevel('loading', kho('A', { staged: 10, loaded: null }))).toBeNull()
    expect(cargoLevel('loading', kho('A', { staged: 0, loaded: 0, total: 0 }))).toBeNull()
    expect(cargoLevel('inTransit', undefined)).toBeNull()
  })
})

describe('việc của kho trên cửa', () => {
  test('bước đang làm kèm đã xong / tổng', () => {
    const [staging, loading] = yard({
      trips: [trip('A', { status: 'LOADING' }), trip('B', { status: 'LOADING' })],
      warehouse: [kho('A', { staged: 3 }), kho('B', { staged: 10, loaded: 4 })],
    })
    expect(staging?.work).toEqual({ step: 'staging', done: 3, total: 10 })
    expect(staging?.subs).toEqual([{ kind: 'staging', recorded: 3, total: 10 }])
    expect(loading?.work).toEqual({ step: 'loading', done: 4, total: 10 })
    expect(loading?.cargo).toBe(0.4)
  })

  test('danh sách chuyến đã mang dòng phụ thì giữ dòng phụ đó', () => {
    const [bay] = yard({ trips: [trip('A', { status: 'LOADING', sub: { kind: 'shortage', count: 2 } })], warehouse: [kho('A', { staged: 3, shortages: 2 })] })
    expect(bay?.subs).toEqual([{ kind: 'shortage', count: 2 }])
    expect(bay?.work).toEqual({ step: 'staging', done: 3, total: 10 })
    expect(bay?.attention).toEqual({ kind: 'shortage', count: 2 })
  })

  test('chỉ có dòng phụ của chuyến, không đọc được kho: vẫn có tiến độ từ dòng phụ', () => {
    const [bay] = yard({ trips: [trip('A', { status: 'LOADING', sub: { kind: 'loading', recorded: 5, total: 20 } })] })
    expect(bay).toMatchObject({ state: 'loading', cargo: 0.25, work: { step: 'loading', done: 5, total: 20 } })
  })

  test('kho chờ xếp nghĩa là phương án đã duyệt; kho chờ tối ưu lại nghĩa là phương án không còn dùng được', () => {
    const [waiting, replan] = yard({
      trips: [trip('A'), trip('B')],
      warehouse: [kho('A', { stage: 'waiting' }), kho('B', { stage: 'replan', replanReason: 'damaged' })],
    })
    expect(waiting).toMatchObject({ plan: 'approved', lamp: 'ready', attention: null, subs: [{ kind: 'approved' }] })
    expect(replan).toMatchObject({ plan: 'stale', lamp: 'attention', attention: { kind: 'replan', reason: 'damaged' }, subs: [{ kind: 'stale' }] })
  })
})

describe('đèn và việc cần chú ý', () => {
  test('đèn theo trạng thái', () => {
    const bays = yard({
      trips: [
        trip('A', { status: 'DRAFT' }), trip('B', { plan: 'approved' }), trip('C', { status: 'LOADING' }),
        trip('D', { status: 'IN_TRANSIT' }), trip('E', { status: 'DELIVERED' }), trip('F', { plan: 'stale' }),
      ],
    })
    expect(bays.map((bay) => bay.lamp)).toEqual(['off', 'ready', 'running', 'off', 'done', 'attention'])
  })

  test('trên đường: sự cố đứng trước nguy cơ trễ hạn; kịp hạn thì không có gì', () => {
    const late = road('A', [stop(1, { done: true, level: 'MISSED' }), stop(2, { level: 'AT_RISK' })])
    expect(bayAttention('inTransit', null, undefined, late)).toEqual({ kind: 'late', level: 'AT_RISK' })
    expect(bayAttention('inTransit', null, undefined, { ...late, incidents: 2 })).toEqual({ kind: 'incident', count: 2 })
    expect(bayAttention('inTransit', null, undefined, road('A', [stop(1, { level: 'OK' })]))).toBeNull()
  })
})

describe('vị trí xe trên dải đường', () => {
  const depot = { lat: 10, lng: 106 }

  test('không có dữ liệu thì không có vị trí', () => {
    expect(roadPosition(undefined)).toBeNull()
    expect(roadPosition(road('A', []))).toBeNull()
  })

  test('chỉ biết số điểm đã xong: xe ở ngay sau điểm vừa xong', () => {
    expect(roadPosition(road('A', [stop(1, { done: true }), stop(2), stop(3), stop(4)]))).toEqual({ progress: 0.25, located: false })
  })

  test('biết vị trí xe: cộng phần quãng đường đã đi tới điểm kế tiếp', () => {
    const fact = road('A', [stop(1, { point: { lat: 10.2, lng: 106 } }), stop(2, { point: { lat: 10.4, lng: 106 } })], { depot, vehicle: { lat: 10.1, lng: 106 } })
    const position = roadPosition(fact)
    expect(position?.progress).toBeCloseTo(0.25, 6)
    expect(position?.located).toBe(true)
  })

  test('xe đã tới điểm kế tiếp mà chưa giao xong thì đứng ngay tại điểm đó', () => {
    expect(roadPosition(road('A', [stop(1, { done: true }), stop(2, { arrived: true }), stop(3), stop(4)]))).toEqual({ progress: 0.5, located: true })
  })

  test('giao xong mọi điểm là cuối đường', () => {
    expect(roadPosition(road('A', [stop(1, { done: true }), stop(2, { done: true })]))).toEqual({ progress: 1, located: true })
  })

  test('cửa của chuyến đang chạy mang số điểm đã giao và điểm kế tiếp', () => {
    const [bay] = yard({ trips: [trip('A', { status: 'IN_TRANSIT' })], road: [road('A', [stop(1, { done: true }), stop(2, { eta: '2026-09-14T07:20:00.000Z' })])] })
    expect(bay?.road).toMatchObject({ done: 1, total: 2, next: { number: 2, name: 'Điểm 2' }, position: { progress: 0.5, located: false } })
  })

  test('chuyến đang chạy mà không đọc được giám sát thì không có phần trên đường', () => {
    expect(yard({ trips: [trip('A', { status: 'IN_TRANSIT' })] })[0]?.road).toBeNull()
  })
})

describe('ngày gần nhất có chuyến', () => {
  const days = (...list: string[]) => list.map((day) => trip(day, { day }))

  test('gần nhất về hai phía; cách đều thì lấy ngày tới', () => {
    expect(nearestDayWithTrips(TODAY, days('2026-09-10', '2026-09-16'))).toBe('2026-09-16')
    expect(nearestDayWithTrips(TODAY, days('2026-09-12', '2026-09-16'))).toBe('2026-09-16')
    expect(nearestDayWithTrips(TODAY, days('2026-09-13', '2026-09-16'))).toBe('2026-09-13')
    expect(nearestDayWithTrips('2026-10-01', days('2026-09-29', '2026-10-31'))).toBe('2026-09-29')
  })

  test('bỏ chuyến đã huỷ và chính ngày đang xem; không còn ngày nào thì null', () => {
    expect(nearestDayWithTrips(TODAY, [trip('A', { day: '2026-09-15', status: 'CANCELLED' }), trip('B')])).toBeNull()
  })
})

test('số đếm của sân', () => {
  const bays = yard({
    trips: [trip('A'), trip('B', { status: 'LOADING' }), trip('C', { status: 'LOADING' }), trip('D', { status: 'IN_TRANSIT' }), trip('E', { status: 'DELIVERED' }), trip('F', { plan: 'stale' })],
    warehouse: [kho('C', { stage: 'loaded' })],
  })
  expect(daySummary(bays)).toEqual({ total: 6, loading: 2, inTransit: 1, delivered: 1, attention: 1 })
})

test('bản chữ chia cửa theo chỗ xe đang đứng, nhóm trống thì bỏ', () => {
  const bays = yard({
    trips: [
      trip('A', { status: 'DELIVERED' }),
      trip('B', { status: 'LOADING' }),
      trip('C', { status: 'IN_TRANSIT' }),
      trip('D', { status: 'DRAFT' }),
    ],
  })
  expect(bayGroups(bays).map((group) => [group.place, group.bays.map((bay) => bay.code)])).toEqual([
    ['dock', ['B', 'D']],
    ['road', ['C']],
    ['delivered', ['A']],
  ])
  expect(bayGroups(bays.slice(0, 1)).map((group) => group.place)).toEqual(['delivered'])
})
