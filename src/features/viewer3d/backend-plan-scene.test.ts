import { describe, expect, test } from 'vitest'
import { ORIENTATION_CODES, orientDimensions } from '@/domain/geometry'
import type { VehicleConfig } from '@/domain/models'
import { loadPlanOf, type LoadPlan, type LoadPlacement } from '@/features/optimization/load-plan-dto'
import type { PlanMetricsDto } from '@/features/optimization/plan-metrics-dto'
import { SERVER_PLAN_METRICS } from '@/test/server-plan-metrics'
import { baseDimensionsOf, orientationOf } from './backend-plan-engine'
import { backendPlacementIds, backendPlanScene, planFitsVehicle, planShownOn, unknownStopCodes } from './backend-plan-scene'

const VEHICLE: VehicleConfig = {
  id: '7', name: 'Xe tải 1,5 tấn', innerLengthCm: 400, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 1500,
  doorWidthCm: 200, doorHeightCm: 200, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
}

const placement = (over: Partial<LoadPlacement> = {}): LoadPlacement => ({
  id: '11', packageId: '301', code: 'PK-301', weightKg: 20, x: 0, y: 0, z: 0, lengthCm: 100, widthCm: 50, heightCm: 40,
  rotationType: 0, step: 1, pinned: false, stopId: '91', stopSequence: null, ...over,
})

const plan = (over: Partial<LoadPlan> = {}): LoadPlan => ({
  id: '501', tripId: '42', jobId: 'job-1', planType: 'GON_NHAT', complete: null, metrics: null, unfit: null, label: 'A', algorithmName: 'EP_DBLF', runAlgorithm: 'EP_DBLF', computationMs: null,
  name: null, volumePercent: null, payloadPercent: 12.5, approved: false, approvedByName: null, centerOfGravityCm: null,
  frontAxleLoadKg: null, rearAxleLoadKg: null, manuallyEdited: false, stale: false, placements: [placement()], unplaced: [], ...over,
})

const STOPS = [
  { id: '92', sequence: 2, name: 'Kho Biên Hoà', deadline: null },
  { id: '91', sequence: 1, name: 'Cửa hàng Thủ Đức', deadline: '2026-11-06T03:00:00.000Z' },
]

describe('backendPlanScene', () => {
  test('mã xoay của dịch vụ tối ưu là bộ ba cạnh dọc X, Y, Z; ngược lại đúng `orientDimensions`', () => {
    expect([0, 1, 2, 3, 4, 5].map(orientationOf)).toEqual(['LWH', 'WLH', 'LHW', 'WHL', 'HLW', 'HWL'])
    expect(orientationOf(null)).toBe('LWH')
    const base = { lengthCm: 120, widthCm: 80, heightCm: 30 }
    for (const code of ORIENTATION_CODES) {
      const placed = orientDimensions(base, code)
      expect(baseDimensionsOf({ lengthCm: placed.placedLengthCm, widthCm: placed.placedWidthCm, heightCm: placed.placedHeightCm }, code)).toEqual(base)
    }
  })

  test('điểm giao theo thứ tự của máy chủ; kiện không mang số điểm thì tra theo mã điểm', () => {
    const scene = backendPlanScene({ tripCode: 'TRIP-1', plan: plan(), vehicle: VEHICLE, stops: STOPS })
    expect(scene.stops.map((stop) => [stop.number, stop.name, stop.packageCount])).toEqual([[1, 'Cửa hàng Thủ Đức', 1], [2, 'Kho Biên Hoà', 0]])
    expect(scene.stops[0]?.deadline).toBe('2026-11-06T03:00:00.000Z')
    expect(scene.placements[0]?.stop).toBe(1)
    expect(scene.isMockResult).toBe(false)
    expect(scene.engineInput?.instances?.map(({ packageInstanceId }) => packageInstanceId)).toEqual(['PK-301'])
  })

  test('kiện thuộc điểm không có trong chuyến là lỗi dữ liệu của máy chủ: `unknownStopCodes` nêu kiện, scene không ném lỗi lúc vẽ', () => {
    const broken = plan({ placements: [placement(), placement({ id: '12', code: 'PK-302', stopId: '999' }), placement({ id: '13', code: '', stopId: null, stopSequence: 0 })] })
    expect(unknownStopCodes(broken, STOPS)).toEqual(['PK-302', '13'])
    expect(unknownStopCodes(plan(), STOPS)).toEqual([])
    const scene = backendPlanScene({ tripCode: 'TRIP-1', plan: broken, vehicle: VEHICLE, stops: STOPS })
    expect(scene.placements.map((item) => item.id)).toEqual(['PK-301'])
  })

  test('bao bì máy chủ trả ở chỗ xếp đi tới kiện của khung 3D; chưa khai, giá trị lạ hay máy chủ cũ không trả thì vắng, không đoán', () => {
    const base = { packageId: 301, stopId: 91, posX: 0, posY: 0, posZ: 0, packedLength: 100, packedWidth: 50, packedHeight: 40 }
    const read = loadPlanOf({
      id: 501, tripId: 42,
      placements: [
        { ...base, id: 11, packageCode: 'PK-1', packagingKind: 'WOOD_CRATE' }, { ...base, id: 12, packageCode: 'PK-2', packagingKind: 'PALLET' },
        { ...base, id: 13, packageCode: 'PK-3', packagingKind: null }, { ...base, id: 14, packageCode: 'PK-4', packagingKind: 'BARREL' }, { ...base, id: 15, packageCode: 'PK-5' },
      ],
    })
    expect(read.placements.map((item) => item.packagingKind)).toEqual(['WOOD_CRATE', 'PALLET', undefined, undefined, undefined])
    expect(read.placements.map((item) => 'packagingKind' in item)).toEqual([true, true, false, false, false])
    const scene = backendPlanScene({ tripCode: 'TRIP-1', plan: read, vehicle: VEHICLE, stops: STOPS })
    expect(scene.placements.map((item) => item.packaging)).toEqual(['WOOD_CRATE', 'PALLET', undefined, undefined, undefined])
    expect(scene.placements.map((item) => 'packaging' in item)).toEqual([true, true, false, false, false])
  })

  test('loại hàng, dễ vỡ, giữ thẳng đứng là của máy chủ; máy chủ cũ hay mã lạ thì vắng, và không đổi luật chỉnh tay', () => {
    const base = { packageId: 301, stopId: 91, posX: 0, posY: 0, posZ: 0, packedLength: 100, packedWidth: 50, packedHeight: 40 }
    const read = loadPlanOf({
      id: 501, tripId: 42,
      placements: [
        { ...base, id: 11, packageCode: 'PK-1', handlingClass: 'FRAGILE', fragile: true, keepUpright: true },
        { ...base, id: 12, packageCode: 'PK-2', handlingClass: 'HAZARDOUS', fragile: false, keepUpright: null },
        { ...base, id: 13, packageCode: 'PK-3', handlingClass: 'LIVE_ANIMALS' }, { ...base, id: 14, packageCode: 'PK-4' },
      ],
    })
    const scene = backendPlanScene({ tripCode: 'TRIP-1', plan: read, vehicle: VEHICLE, stops: STOPS })
    expect(scene.placements.map(({ handlingClass, fragile, keepUpright }) => ({ handlingClass, fragile, keepUpright }))).toEqual([
      { handlingClass: 'FRAGILE', fragile: true, keepUpright: true },
      { handlingClass: 'HAZARDOUS', fragile: false, keepUpright: undefined },
      { handlingClass: undefined, fragile: false, keepUpright: undefined },
      { handlingClass: undefined, fragile: false, keepUpright: undefined },
    ])
    expect(scene.placements.map((item) => 'handlingClass' in item)).toEqual([true, true, false, false])
    const bare = backendPlanScene({ tripCode: 'TRIP-1', plan: loadPlanOf({ id: 501, tripId: 42, placements: [{ ...base, id: 11, packageCode: 'PK-1' }] }), vehicle: VEHICLE, stops: STOPS })
    expect(scene.orientationRulesById.get('PK-1')).toEqual(bare.orientationRulesById.get('PK-1'))
  })

  test('số máy chủ không trả thì vắng, không vẽ 0', () => {
    const scene = backendPlanScene({ tripCode: 'TRIP-1', plan: plan(), vehicle: VEHICLE, stops: STOPS })
    expect(scene.metrics?.payloadUtilizationPercent).toBe(12.5)
    // Máy chủ không trả lấp đầy thể tích: tính từ chính kiện đã xếp và lòng thùng (100 × 50 × 40 / 400 × 200 × 200)
    expect(scene.metrics?.volumeUtilizationPercent).toBeCloseTo(1.25)
    expect(Number.isNaN(scene.metrics?.runtimeMs)).toBe(true)
    expect(scene.metrics).not.toHaveProperty('frontAxleLoadKg')
    expect(scene.metrics).not.toHaveProperty('centerOfGravityCm')
  })

  test('hướng đặt được phép theo `allowedRotations` của máy chủ, luôn gồm hướng đang xếp; máy chủ không trả thì chỉ hướng đang xếp', () => {
    const scene = backendPlanScene({
      tripCode: 'TRIP-1', vehicle: VEHICLE, stops: STOPS,
      plan: plan({ placements: [
        placement({ allowedRotations: [1, 0] }),
        placement({ id: '12', code: 'PK-302', rotationType: 3, allowedRotations: [0] }),
        placement({ id: '13', code: 'PK-303', rotationType: 1 }),
      ] }),
    })
    expect(scene.orientationRulesById.get('PK-301')?.allowedOrientations).toEqual(['LWH', 'WLH'])
    expect(scene.orientationRulesById.get('PK-302')?.allowedOrientations).toEqual(['LWH', 'WHL'])
    expect(scene.orientationRulesById.get('PK-303')?.allowedOrientations).toEqual(['WLH'])
    expect(scene.engineInput?.instances?.map(({ allowedOrientations }) => allowedOrientations)).toEqual([['LWH', 'WLH'], ['LWH', 'WHL'], ['WLH']])
  })

  test('kiện chưa xếp chỉ có mã và lý do; lý do lạ là UNKNOWN', () => {
    const scene = backendPlanScene({
      tripCode: 'TRIP-1', vehicle: VEHICLE, stops: STOPS,
      plan: plan({ unplaced: [{ packageId: '302', code: 'PK-302', reason: 'OVER_WEIGHT', size: null, weightKg: null }, { packageId: '303', code: 'PK-303', reason: 'LẠ', size: null, weightKg: null }] }),
    })
    expect(scene.unplaced.map((item) => [item.name, item.reasonCode, item.detailUnknown])).toEqual([['PK-302', 'OVER_PAYLOAD', true], ['PK-303', 'UNKNOWN', true]])
  })

  test('CONSTRAINT_VIOLATED kèm mã solver giữ mã cụ thể, không thành UNKNOWN', () => {
    const scene = backendPlanScene({
      tripCode: 'TRIP-1', vehicle: VEHICLE, stops: STOPS,
      plan: plan({ unplaced: [{
        packageId: '747', code: 'PA-001-001', reason: 'CONSTRAINT_VIOLATED',
        violatedConstraints: ['AXLE_CONFIG_MISSING'], size: null, weightKg: null,
      }] }),
    })
    expect(scene.unplaced[0]).toMatchObject({
      reasonCode: 'CONSTRAINT_VIOLATED',
      solverConstraints: ['AXLE_CONFIG_MISSING'],
      detailUnknown: true,
    })
  })

  test('mã của luật vật lý mới cho lý do xếp chồng / thứ tự dỡ, mã còn lại giữ "vi phạm ràng buộc" kèm câu của mã', () => {
    const unplacedOf = (violatedConstraints: string[]) => ({
      packageId: '747', code: 'PA-001-001', reason: 'CONSTRAINT_VIOLATED', violatedConstraints, size: null, weightKg: null,
    })
    const scene = backendPlanScene({
      tripCode: 'TRIP-1', vehicle: VEHICLE, stops: STOPS,
      plan: plan({ unplaced: [
        unplacedOf(['STACK_PRESSURE_EXCEEDED']), unplacedOf(['LIFO_BLOCKED']), unplacedOf(['FLOOR_LOAD_EXCEEDED', 'MUST_LOAD_UNPLACED']),
      ] }),
    })
    expect(scene.unplaced.map((item) => item.reasonCode)).toEqual(['STACKING_VIOLATION', 'LIFO_VIOLATION', 'CONSTRAINT_VIOLATED'])
    expect(scene.unplaced[2]?.solverConstraints).toEqual(['FLOOR_LOAD_EXCEEDED', 'MUST_LOAD_UNPLACED'])
  })
})

describe('backendPlacementIds', () => {
  test('mã trên khung 3D (mã kiện khi duy nhất, không thì mã chỗ xếp) dẫn về đúng mã chỗ xếp của máy chủ để ghim', () => {
    const twin = plan({ placements: [placement(), placement({ id: '12', packageId: '302', code: 'PK-302' }), placement({ id: '13', packageId: '303', code: 'PK-302' })] })
    const scene = backendPlanScene({ tripCode: 'TRIP-1', plan: twin, vehicle: VEHICLE, stops: STOPS })
    const ids = backendPlacementIds(twin)
    expect(scene.placements.map((item) => ids.get(item.id))).toEqual(['11', '12', '13'])
    expect([...ids.keys()]).toEqual(['PK-301', '12', '13'])
  })

  test('giờ đến dự kiến của tuyến máy chủ cho mức hạn từng điểm; điểm chưa có giờ đến thì không có mức hạn', () => {
    const stops = [
      { id: '91', sequence: 1, name: 'Cửa hàng Thủ Đức', deadline: '2026-11-06T03:00:00.000Z', plannedArrival: '2026-11-06T02:50:00.000Z' },
      { id: '92', sequence: 2, name: 'Kho Biên Hoà', deadline: '2026-11-06T04:00:00.000Z', plannedArrival: null },
    ]
    const scene = backendPlanScene({ tripCode: 'TRIP-1', plan: plan(), vehicle: VEHICLE, stops })
    expect(scene.stops.map((stop) => [stop.eta, stop.deadlineStatus])).toEqual([['2026-11-06T02:50:00.000Z', 'AT_RISK'], [undefined, undefined]])
  })

  /** Hai kiện của điểm 1 (301, 302) và một kiện của điểm 2 (303), kèm bảng chỉ số máy chủ trả. */
  const measured = (planMetrics: PlanMetricsDto) => loadPlanOf({
    id: 501, tripId: 42, planMetrics, planType: 'GOM_DIEM_GIAO', complete: true,
    placements: ([[11, 301, 91, 300], [12, 302, 91, 200], [13, 303, 92, 0]] as const).map(([id, packageId, stopId, posX], index) => ({
      id, packageId, packageCode: `PK-${packageId}`, stopId, posX, posY: 0, posZ: 0, packedLength: 100, packedWidth: 50, packedHeight: 40, stepSequence: index + 1,
    })),
  })

  test('chỉ số máy chủ vào scene theo mã trên khung 3D: thứ tự dỡ từng điểm và kiện dễ đổ, dễ trượt', () => {
    const scene = backendPlanScene({ tripCode: 'TRIP-1', plan: measured(SERVER_PLAN_METRICS), vehicle: VEHICLE, stops: STOPS })
    expect(scene.savedMetrics?.absence).toBeNull()
    expect(scene.savedMetrics?.metrics?.stops.map(({ stop, unloadOrder }) => [stop, unloadOrder])).toEqual([[1, ['PK-302', 'PK-301']], [2, null]])
    expect(scene.savedMetrics?.metrics?.restraint?.packages.map(({ packageInstanceId }) => packageInstanceId)).toEqual(['PK-301', 'PK-302'])
    // Điểm 2 không có thứ tự dỡ thẳng ra cửa: không ghép thứ tự nửa vời cho cả xe
    expect(scene.placements.map(({ unloadingOrder }) => unloadingOrder)).toEqual([0, 0, 0])
  })

  test('mọi điểm có thứ tự dỡ thì thứ tự dỡ cả xe là điểm 1 trước rồi điểm 2', () => {
    const scene = backendPlanScene({
      tripCode: 'TRIP-1', vehicle: VEHICLE, stops: STOPS,
      plan: measured({ ...SERVER_PLAN_METRICS, stops: SERVER_PLAN_METRICS.stops.map((stop) => (stop.stopId === 92 ? { ...stop, unloadOrder: [303] } : stop)) }),
    })
    expect(scene.placements.map(({ id, unloadingOrder }) => [id, unloadingOrder])).toEqual([['PK-301', 2], ['PK-302', 1], ['PK-303', 3]])
  })

  test('phương án cũ hay đã chỉnh tay không có chỉ số: scene nói vì sao, không có số nào', () => {
    const absenceOf = (over: Partial<LoadPlan>) => backendPlanScene({ tripCode: 'TRIP-1', plan: plan(over), vehicle: VEHICLE, stops: STOPS }).savedMetrics
    expect(absenceOf({})).toEqual({ metrics: null, absence: 'legacy' })
    expect(absenceOf({ manuallyEdited: true })).toEqual({ metrics: null, absence: 'edited' })
  })
})

describe('planShownOn', () => {
  // Xe nhỏ hơn sau khi đổi xe: lòng thùng 300 × 150 × 150 cm
  const SMALLER: VehicleConfig = { ...VEHICLE, id: '8', innerLengthCm: 300, innerWidthCm: 150, innerHeightCm: 150 }
  const wide = placement({ x: 250, lengthCm: 100 })

  test('kiện vừa lòng thùng: vẽ nguyên phương án, kể cả khi lỗi thời', () => {
    const fresh = plan({ placements: [wide] })
    expect(planFitsVehicle(fresh, VEHICLE)).toBe(true)
    expect(planShownOn(fresh, VEHICLE)).toEqual({ plan: fresh, otherVehicle: false })
    const stale = plan({ stale: true })
    expect(planShownOn(stale, SMALLER)).toEqual({ plan: stale, otherVehicle: false })
  })

  test('phương án lỗi thời mà kiện trồi khỏi lòng thùng xe hiện tại: không đặt kiện nào vào xe mới, giữ kiện chưa xếp', () => {
    const unplaced = [{ packageId: '302', code: 'PK-302', reason: null, size: null, weightKg: null }]
    const stale = plan({ stale: true, placements: [placement(), wide], unplaced })
    expect(planFitsVehicle(stale, SMALLER)).toBe(false)
    const shown = planShownOn(stale, SMALLER)
    expect(shown.otherVehicle).toBe(true)
    const scene = backendPlanScene({ tripCode: 'TRIP-1', plan: shown.plan, vehicle: SMALLER, stops: STOPS })
    expect(scene.placements).toEqual([])
    expect(scene.unplaced.map((item) => item.packageId)).toEqual(['302'])
    expect(scene.vehicle.innerLengthCm).toBe(300)
  })

  test('phương án chưa lỗi thời không bị giấu kiện dù số không khớp (máy chủ chưa đánh dấu lỗi thời thì không đoán)', () => {
    expect(planShownOn(plan({ placements: [wide] }), SMALLER).otherVehicle).toBe(false)
  })

  test('mép kiện chạm đúng vách vẫn là vừa (so qua EPSILON)', () => {
    expect(planFitsVehicle(plan({ placements: [placement({ x: 100.4, lengthCm: 299.6 })] }), VEHICLE)).toBe(true)
    expect(planFitsVehicle(plan({ placements: [placement({ x: -0.5 })] }), VEHICLE)).toBe(false)
  })
})
