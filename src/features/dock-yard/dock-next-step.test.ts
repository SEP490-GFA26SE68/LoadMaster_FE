import { describe, expect, it } from 'vitest'
import { can } from '@/features/auth/permissions'
import { dockBay, type DockBay, type DockTrip, type RoadFact, type RoadStop, type WarehouseFact } from './dock-model'
import { nextStep, type StepAccess } from './dock-next-step'

const TRIP: DockTrip = {
  code: 'TRIP-7', serverId: '7', name: 'Biên Hoà – Thủ Đức', day: '2026-09-14', departureAt: null, vehicleName: 'Isuzu', driverName: null,
  stopCount: 2, packageCount: 40, status: 'PLANNED', sub: null, extraSub: null, plan: null,
}
const FACT: WarehouseFact = { code: 'TRIP-7', stage: 'working', staged: 40, loaded: 10, total: 40, shortages: 0, replanReason: null }

const bay = (trip: Partial<DockTrip>, warehouse?: Partial<WarehouseFact>, road?: RoadFact): DockBay => {
  const made = dockBay({ ...TRIP, ...trip }, { ...(warehouse ? { warehouse: { ...FACT, ...warehouse } } : {}), ...(road ? { road } : {}) })
  if (!made) throw new Error('Chuyến thử không có cửa')
  return made
}

const stop = (number: number, patch: Partial<RoadStop> = {}): RoadStop => ({
  number, name: `Khách ${number}`, done: false, arrived: false, arrivedAt: null, point: null, eta: null, level: null, ...patch,
})
const running = (stops: RoadStop[]) =>
  bay({ status: 'IN_TRANSIT' }, undefined, { code: 'TRIP-7', depot: null, vehicle: null, stops, incidents: 0, isMockResult: false })

const DISPATCHER: StepAccess = { can: (permission) => can('dispatcher', permission), monitoring: true }
const MANAGER: StepAccess = { can: (permission) => can('companyManager', permission), monitoring: true }

describe('bước tiếp theo của một cửa', () => {
  it('chuyến nháp: thiếu điểm giao, hoặc thiếu tuyến, đều mở Chi tiết chuyến', () => {
    expect(nextStep(bay({ status: 'DRAFT', stopCount: 0 }), DISPATCHER)).toEqual({ action: 'detail', reason: 'noStops', to: '/chuyen/TRIP-7' })
    expect(nextStep(bay({ status: 'DRAFT' }), DISPATCHER)).toEqual({ action: 'detail', reason: 'routeMissing', to: '/chuyen/TRIP-7' })
  })

  it('đã lập kế hoạch, chưa có phương án: điều phối viên mở Thiết lập tối ưu, quản lý công ty mở Chi tiết chuyến', () => {
    expect(nextStep(bay({ plan: 'none' }), DISPATCHER)).toEqual({ action: 'optimize', reason: 'planMissing', to: '/chuyen/TRIP-7/toi-uu' })
    expect(nextStep(bay({ plan: 'none' }), MANAGER)).toEqual({ action: 'detail', reason: 'planMissing', to: '/chuyen/TRIP-7' })
  })

  it('phương án lỗi thời, và chuyến kho trả lại chờ lập lại, đều cần tối ưu lại', () => {
    expect(nextStep(bay({ plan: 'stale' }), DISPATCHER)).toMatchObject({ action: 'optimize', reason: 'planStale' })
    expect(nextStep(bay({ plan: 'stale' }, { stage: 'replan', replanReason: 'damaged' }), DISPATCHER)).toMatchObject({ action: 'optimize', reason: 'replan' })
    expect(nextStep(bay({}, { stage: 'replan', replanReason: 'shortage' }), MANAGER)).toMatchObject({ action: 'detail', reason: 'replan' })
  })

  it('có phương án chờ duyệt thì So sánh, đã duyệt thì mở phương án', () => {
    expect(nextStep(bay({ plan: 'ready' }), MANAGER)).toEqual({ action: 'compare', reason: 'planReady', to: '/chuyen/TRIP-7/so-sanh' })
    expect(nextStep(bay({ plan: 'approved' }), DISPATCHER)).toEqual({ action: 'planner', reason: 'planApproved', to: '/chuyen/TRIP-7/phuong-an' })
  })

  it('biết lần chạy thì So sánh mở đúng lần đó', () => {
    expect(nextStep(bay({ plan: 'ready' }), MANAGER, 'RUN 9').to).toBe('/chuyen/TRIP-7/so-sanh?lan-chay=RUN%209')
    expect(nextStep(bay({ plan: 'approved' }), MANAGER, 'RUN 9').to).toBe('/chuyen/TRIP-7/phuong-an')
  })

  it('chưa biết phương án thế nào thì không đoán', () => {
    expect(nextStep(bay({ plan: null }), DISPATCHER)).toEqual({ action: 'detail', reason: 'planUnknown', to: '/chuyen/TRIP-7' })
  })

  it('ở kho: đang soạn, đang xếp, báo thiếu, xếp xong', () => {
    const loading = (fact: Partial<WarehouseFact>) => nextStep(bay({ status: 'LOADING' }, fact), DISPATCHER)
    expect(loading({ staged: 12, loaded: 0 })).toEqual({ action: 'detail', reason: 'staging', to: '/chuyen/TRIP-7' })
    expect(loading({})).toMatchObject({ action: 'detail', reason: 'loading' })
    expect(loading({ shortages: 2 })).toMatchObject({ action: 'detail', reason: 'shortage' })
    expect(loading({ stage: 'loaded', loaded: 40 })).toMatchObject({ action: 'detail', reason: 'loaded' })
  })

  it('đang chạy: mở đúng chuyến ở Giám sát; không cùng nguồn thì về Chi tiết chuyến', () => {
    expect(nextStep(bay({ status: 'IN_TRANSIT' }), MANAGER)).toEqual({ action: 'monitoring', reason: 'onRoad', to: '/giam-sat?chuyen=TRIP-7' })
    expect(nextStep(bay({ status: 'IN_TRANSIT' }), { ...MANAGER, monitoring: false })).toEqual({ action: 'detail', reason: 'onRoad', to: '/chuyen/TRIP-7' })
  })

  it('xe đã tới điểm mà tài xế chưa hoàn tất: nói đang ở điểm đó, không nói đang trên đường', () => {
    expect(nextStep(running([stop(1, { done: true, arrived: true }), stop(2, { arrived: true }), stop(3)]), DISPATCHER)).toEqual({
      action: 'monitoring', reason: 'atStop', stop: 2, to: '/giam-sat?chuyen=TRIP-7',
    })
    expect(nextStep(running([stop(1, { done: true, arrived: true }), stop(2)]), DISPATCHER)).toMatchObject({ reason: 'onRoad' })
  })

  it('mọi điểm đã hoàn tất mà chuyến chưa đóng thì không nói còn đang giao', () => {
    expect(nextStep(running([stop(1, { done: true, arrived: true })]), DISPATCHER)).toMatchObject({ action: 'monitoring', reason: 'allStopsDone' })
    expect(nextStep(running([]), DISPATCHER)).toMatchObject({ reason: 'onRoad' })
  })

  it('đã giao: mở Báo cáo chuyến', () => {
    expect(nextStep(bay({ status: 'DELIVERED' }), MANAGER)).toEqual({ action: 'report', reason: 'delivered', to: '/chuyen/TRIP-7/bao-cao' })
  })

  it('mã chuyến có ký tự lạ vẫn là một đoạn đường dẫn', () => {
    expect(nextStep(bay({ code: 'T/1 2', status: 'IN_TRANSIT' }), MANAGER).to).toBe('/giam-sat?chuyen=T%2F1%202')
    expect(nextStep(bay({ code: 'T/1 2', plan: 'ready' }), MANAGER).to).toBe('/chuyen/T%2F1%202/so-sanh')
  })
})
