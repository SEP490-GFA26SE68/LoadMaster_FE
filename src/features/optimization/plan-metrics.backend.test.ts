import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { SERVER_PLAN_METRICS, SERVER_UNFIT } from '@/test/server-plan-metrics'
import { fetchJobPlans, fetchTripLoadPlans } from './load-plans-backend-api'

/**
 * Tên phương án, bảng chỉ số, lý do không xếp hết và lý do đặt của từng chỗ xếp mà máy chủ trả: đọc chặt, giá trị lạ bị bỏ; phương án cũ
 * và bản chỉnh tay không có bảng chỉ số là `null` — màn nói không có, không vẽ 0.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const BOX = { packageId: 301, packageCode: 'PK-301', weightKg: '20', posX: '0', posY: '0', posZ: '0', packedLength: '100', packedWidth: '50',
  packedHeight: '40', rotationType: 1, stepSequence: 1, stopId: 91, stopSequence: 1 }

const PLAN = (id: number, label: string | null, extra: object = {}, placements: readonly object[] = [{ ...BOX, id: id * 10 }]) => ({
  id, tripId: 42, jobUuid: 'job-1', objective: null, candidateLabel: label, algorithmName: 'EP_DBLF', computationMs: null,
  volumeUtilization: '0.6', weightUtilization: null, approved: false, approvedByName: null, placements, unplaced: [], ...extra,
})

async function plansOf(...plans: object[]) {
  stubBackend({ 'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope(plans) } })
  return fetchJobPlans('job-1')
}

test('tên phương án đọc theo mã; phương án cũ và mã lạ không có tên', async () => {
  const plans = await plansOf(
    PLAN(1, 'A', { planType: 'GON_NHAT', objective: 'GON_NHAT', complete: true }),
    PLAN(2, 'B', { objective: 'GOM_DIEM_GIAO', complete: false }),
    PLAN(3, 'C', { planType: 'MOI_NHAT', objective: 'MAX_VOLUME', complete: null }),
  )
  expect(plans.map((plan) => [plan.label, plan.planType, plan.complete])).toEqual([['A', 'GON_NHAT', true], ['B', 'GOM_DIEM_GIAO', false], ['C', null, null]])
})

test('bảng chỉ số: mã kiện thành chuỗi, điểm giao theo thứ tự giao', async () => {
  const [plan] = await plansOf(PLAN(1, 'A', { planType: 'GON_NHAT', planMetrics: SERVER_PLAN_METRICS }))
  expect(plan?.metrics).toEqual({
    usedLengthCm: 459, usedLengthRatio: 0.74, volumeFill: 0.61, weightFill: 0.4, packedCount: 3, totalCount: 4, stopOverlapCm: 12.5,
    weightHeightKgCm: 123456, minSupportRatio: 0.82,
    stops: [
      { stop: 1, packageCount: 2, weightKg: 40, volumeCm3: 400000, startXCm: 300, endXCm: 459, farthestFromDoorCm: 220, unloadOrder: ['302', '301'] },
      { stop: 2, packageCount: 1, weightKg: 20, volumeCm3: 200000, startXCm: 0, endXCm: 312.5, farthestFromDoorCm: 520, unloadOrder: null },
    ],
    restraint: {
      looseCount: 2, tipCount: 1, slideCount: 2, brakingG: 0.8, corneringG: 0.5, friction: 0.3, maxGapCm: 15, frictionAssumed: true,
      packages: [
        { packageInstanceId: '301', tipsWhen: ['BRAKING', 'CORNERING'], slidesWhen: ['BRAKING'] },
        { packageInstanceId: '302', tipsWhen: [], slidesWhen: ['CORNERING'] },
      ],
    },
    reference: { centerOfGravityCm: { x: 230, y: 110, z: 60 }, frontAxleKg: 1500, rearAxleKg: null },
  })
})

test('số bắt buộc vắng hay ngoài khoảng thì không có bảng chỉ số; phần phụ sai dạng chỉ mất phần đó', async () => {
  const broken = (patch: object) => PLAN(1, 'A', { planMetrics: { ...SERVER_PLAN_METRICS, ...patch } })
  for (const patch of [{ usedLengthCm: null }, { usedLengthRatio: 1.4 }, { packedCount: 5 }, { minSupportRatio: 'x' }, { stopOverlapCm: -1 }]) {
    const [plan] = await plansOf(broken(patch))
    expect(plan?.metrics, JSON.stringify(patch)).toBeNull()
  }
  const [plan] = await plansOf(broken({
    weightFill: null, restraint: null, reference: null,
    stops: [{ ...SERVER_PLAN_METRICS.stops[0], stopSequence: null }, SERVER_PLAN_METRICS.stops[1]],
  }))
  expect(plan?.metrics).toMatchObject({ weightFill: null, restraint: null, reference: { centerOfGravityCm: null, frontAxleKg: null, rearAxleKg: null } })
  expect(plan?.metrics?.stops.map((stop) => stop.stop)).toEqual([1])
  const [odd] = await plansOf(broken({ restraint: { ...SERVER_PLAN_METRICS.restraint, packages: [
    { packageId: 301, tipsWhen: ['BRAKING', 'REVERSING'], slidesWhen: null }, { packageId: null, tipsWhen: ['BRAKING'] }, { packageId: 305, tipsWhen: ['REVERSING'] },
  ] } }))
  expect(odd?.metrics?.restraint?.packages).toEqual([{ packageInstanceId: '301', tipsWhen: ['BRAKING'], slidesWhen: [] }])
})

test('phương án cũ, máy chủ cũ, bản chỉnh tay: không có chỉ số, không có lý do', async () => {
  const [old, edited] = await plansOf(PLAN(1, null), PLAN(2, null, { planType: 'VUNG_NHAT', planMetrics: null, unfit: null, manuallyEdited: true, complete: true }))
  expect(old).toMatchObject({ planType: null, complete: null, metrics: null, unfit: null })
  expect(edited).toMatchObject({ planType: 'VUNG_NHAT', complete: true, metrics: null, unfit: null, manuallyEdited: true })
  expect(old?.placements[0]).not.toHaveProperty('why')
})

test('không xếp hết: loại kết luận, lý do theo mã đã biết, mã kiện là chuỗi', async () => {
  const [plan, unknown, unknownReason] = await plansOf(
    PLAN(1, 'A', { complete: false, unfit: SERVER_UNFIT }),
    PLAN(2, 'B', { unfit: { ...SERVER_UNFIT, kind: 'NO_IDEA' } }),
    PLAN(3, 'C', { unfit: { kind: 'NOT_FOUND_IN_TIME', reasons: [{ code: 'NEW_REASON', packageIds: [1] }], unplacedPackageIds: null } }),
  )
  expect(plan?.unfit).toEqual({
    kind: 'CANNOT_FIT', unplacedPackageIds: ['303'],
    reasons: [{ code: 'TOTAL_WEIGHT_EXCEEDS_PAYLOAD', packageIds: [] }, { code: 'PACKAGE_CANNOT_PASS_DOOR', packageIds: ['303'] }],
  })
  expect(unknown?.unfit).toBeNull()
  expect(unknownReason?.unfit).toEqual({ kind: 'NOT_FOUND_IN_TIME', reasons: [], unplacedPackageIds: [] })
})

test('lý do đặt của chỗ xếp: mã lạ, mã trùng và số ngoài khoảng bị bỏ', async () => {
  stubBackend({
    'GET /api/trips/42/load-plans': { body: envelope({ tripId: 42, approvedPlanId: null, plans: [PLAN(1, 'A', {}, [
      { ...BOX, id: 11, reasonCodes: ['BOTTOM_HIGH_CAPACITY', 'HEAVY_LOW', 'NEW_CODE', 'HEAVY_LOW'], supportRatio: '0.85', distanceToDoorCm: '120.04' },
      { ...BOX, id: 12, reasonCodes: ['PINNED'], supportRatio: '1.4', distanceToDoorCm: '-3' },
      { ...BOX, id: 13, reasonCodes: ['NEW_CODE'], supportRatio: null, distanceToDoorCm: null },
    ])] }) },
  })
  const { plans: [plan] } = await fetchTripLoadPlans('42')
  const [full, pinned, unknown] = plan?.placements ?? []
  expect(full?.why).toEqual({ reasons: ['BOTTOM_HIGH_CAPACITY', 'HEAVY_LOW'], supportRatio: 0.85, distanceToDoorCm: 120 })
  expect(pinned?.why).toEqual({ reasons: ['PINNED'] })
  expect(unknown).not.toHaveProperty('why')
})
