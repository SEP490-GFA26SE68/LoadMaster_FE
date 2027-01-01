import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { envelope, stubBackend } from '@/test/fake-backend'
import { fetchJobPlans, fetchOptimizationJob, fetchTripLoadPlans, startLoadingOptimization } from './load-plans-backend-api'
import { approveBackendLoadPlan } from '@/features/viewer3d/viewer-backend-api'
import { removeAllBackendRequirements, removeBackendRequirement, cancelBackendTrip, updateBackendTrip } from '@/features/trips/trip-edit-backend-api'

/**
 * Chuyến và phương án xếp hàng nối backend (`usesBackend('trips')`): mỗi hàm gọi đúng endpoint, đổi DTO camelCase của máy chủ sang kiểu
 * của màn; số máy chủ không trả là `null`, không phải 0.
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

const PLAN = (id: number, label: string | null, planType: string | null) => ({
  id, tripId: 42, jobUuid: 'job-1', objective: planType, planType, candidateLabel: label, algorithmName: 'EP_DBLF', computationMs: 840,
  volumeUtilization: '0.625', weightUtilization: null, approved: false, approvedByName: null, cogX: null, cogY: null, cogZ: null,
  frontAxleLoad: null, rearAxleLoad: null,
  placements: [{ id: id * 10, packageId: 301, packageCode: 'PK-301', weightKg: '20.5', posX: '0', posY: '0', posZ: '0',
    packedLength: '100', packedWidth: '50', packedHeight: '40', rotationType: 1, stepSequence: 1, stopId: 91, stopSequence: 1 }],
  unplaced: [{ packageId: 302, trackingBarcode: 'BC-302', reason: 'CONSTRAINT_VIOLATED', violatedConstraints: ['AXLE_CONFIG_MISSING'] }],
})

test('chạy tối ưu gửi một lần chạy và đọc trạng thái job tới khi xong', async () => {
  const backend = stubBackend({
    'POST /api/trips/42/optimize-loading': { body: envelope({ jobId: 'job-1', tripId: 42 }) },
    'GET /api/trips/optimization-jobs/job-1': { body: envelope({ jobId: 'job-1', status: 'NO_SOLUTION', computationMs: 1200, packedPlanCount: 0 }) },
  })
  await expect(startLoadingOptimization('42', '11111111-1111-4111-8111-111111111111')).resolves.toEqual({ jobId: 'job-1', pinnedCount: 0 })
  await expect(fetchOptimizationJob('job-1')).resolves.toMatchObject({ status: 'NO_SOLUTION', finished: true, computationMs: 1200, packedPlanCount: 0 })
  expect(backend.calls.map((call) => `${call.method} ${call.path}`)).toEqual(['POST /api/trips/42/optimize-loading', 'GET /api/trips/optimization-jobs/job-1'])
})

test('giữ ghim gửi mã số phương án nguồn và đọc số kiện đã ghim máy chủ giữ', async () => {
  const backend = stubBackend({
    'POST /api/trips/42/optimize-loading': { body: envelope({ jobId: 'job-2', tripId: 42, pinnedCount: 3 }) },
  })
  await expect(startLoadingOptimization('42', '11111111-1111-4111-8111-111111111111', '12')).resolves.toEqual({ jobId: 'job-2', pinnedCount: 0 })
  expect(backend.calls.map((call) => call.body)).toEqual([{ keepPinsFromPlanId: 12 }])
})

test('trạng thái cũ TIMEOUT đọc là FAILED; job đang chạy chưa xong', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/a': { body: envelope({ jobId: 'a', status: 'TIMEOUT' }) },
    'GET /api/trips/optimization-jobs/b': { body: envelope({ jobId: 'b', status: 'RUNNING' }) },
  })
  await expect(fetchOptimizationJob('a')).resolves.toMatchObject({ status: 'TIMEOUT', finished: true, packedPlanCount: null })
  await expect(fetchOptimizationJob('b')).resolves.toMatchObject({ status: 'RUNNING', finished: false })
})

test('phương án của một lần chạy theo thứ tự A · B · C, kèm tên; số vắng là null', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([PLAN(3, 'C', 'VUNG_NHAT'), PLAN(1, 'A', 'GON_NHAT'), PLAN(2, 'B', 'GOM_DIEM_GIAO')]) },
  })
  const plans = await fetchJobPlans('job-1')
  expect(plans.map((plan) => [plan.id, plan.label, plan.planType])).toEqual([['1', 'A', 'GON_NHAT'], ['2', 'B', 'GOM_DIEM_GIAO'], ['3', 'C', 'VUNG_NHAT']])
  const [first] = plans
  expect(first).toMatchObject({ volumePercent: 62.5, payloadPercent: null, frontAxleLoadKg: null, centerOfGravityCm: null, metrics: null, computationMs: 840 })
  expect(first?.placements[0]).toMatchObject({ code: 'PK-301', weightKg: 20.5, lengthCm: 100, rotationType: 1, stopId: '91', stopSequence: 1 })
  expect(first?.unplaced).toEqual([{
    packageId: '302', code: 'BC-302', reason: 'CONSTRAINT_VIOLATED',
    violatedConstraints: ['AXLE_CONFIG_MISSING'], size: null, weightKg: null,
  }])
})

test('phương án của chuyến kèm phương án đã duyệt; Duyệt gọi endpoint của phương án', async () => {
  const backend = stubBackend({
    'GET /api/trips/42/load-plans': { body: envelope({ tripId: 42, approvedPlanId: 2, plans: [PLAN(1, 'A', 'GON_NHAT'), PLAN(2, 'B', 'GOM_DIEM_GIAO')] }) },
    'POST /api/load-plans/1/approve': { body: envelope({ ...PLAN(1, 'A', 'GON_NHAT'), approved: true, approvedByName: 'Nguyễn Văn An' }) },
  })
  const trip = await fetchTripLoadPlans('42')
  expect(trip.approvedPlanId).toBe('2')
  expect(trip.plans).toHaveLength(2)
  await expect(approveBackendLoadPlan('1')).resolves.toMatchObject({ id: '1', approved: true, approvedByName: 'Nguyễn Văn An' })
  expect(backend.calls.at(-1)).toMatchObject({ method: 'POST', path: '/api/load-plans/1/approve' })
})

test('sửa chuyến chỉ gửi trường đã đổi; bỏ tài xế là unassignDriver; giờ là giờ Việt Nam không múi giờ', async () => {
  const backend = stubBackend({
    'PATCH /api/trips/42': { body: envelope(null) },
    'POST /api/trips/42/cancel': { body: envelope(null) },
    'DELETE /api/trips/42/delivery-requirements/7': { body: envelope(null) },
    'DELETE /api/trips/42/delivery-requirements': { body: envelope(null) },
  })
  await updateBackendTrip('42', { name: '  Tuyến Thủ Đức  ', driverId: null })
  await updateBackendTrip('42', { departureAt: '2026-11-06T01:30:00.000Z', vehicleId: '5', driverId: '9' })
  await cancelBackendTrip('42', ' Khách hoãn giao ')
  await removeBackendRequirement('42', '7')
  await removeAllBackendRequirements('42')
  expect(backend.calls.map((call) => call.body ?? null)).toEqual([
    { tripName: 'Tuyến Thủ Đức', unassignDriver: true },
    { departureTime: expect.stringMatching(/^2026-11-06T08:30(:00)?$/), vehicleId: 5, driverId: 9 },
    { reason: 'Khách hoãn giao' },
    null,
    null,
  ])
  expect(backend.calls.map((call) => `${call.method} ${call.path}`)).toEqual([
    'PATCH /api/trips/42', 'PATCH /api/trips/42', 'POST /api/trips/42/cancel', 'DELETE /api/trips/42/delivery-requirements/7',
    'DELETE /api/trips/42/delivery-requirements',
  ])
})

test('trạng thái job mang cảnh báo dữ liệu: mã lạ bị bỏ, máy chủ cũ không trả là rỗng', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/w': { body: envelope({ jobId: 'w', status: 'COMPLETED', dataWarnings: [
      { code: 'PACKAGE_TYPE_MISSING', packageIds: ['4'] },
      { code: 'NEW_SERVER_WARNING', packageIds: ['5'] },
    ] }) },
    'GET /api/trips/optimization-jobs/old': { body: envelope({ jobId: 'old', status: 'COMPLETED' }) },
  })
  await expect(fetchOptimizationJob('w')).resolves.toMatchObject({ dataWarnings: [
    { code: 'PACKAGE_TYPE_MISSING', packageIds: ['4'] },
  ] })
  await expect(fetchOptimizationJob('old')).resolves.toMatchObject({ dataWarnings: [] })
})

test('ngày tạo của phương án đọc từ máy chủ; máy chủ cũ hay giá trị rỗng thì vắng', async () => {
  stubBackend({ 'GET /api/trips/42/load-plans': { body: envelope({ tripId: 42, approvedPlanId: null, plans: [
    { ...PLAN(1, 'A', 'GON_NHAT'), createdAt: '2026-12-27T08:12:30Z' }, { ...PLAN(2, 'B', 'GOM_DIEM_GIAO'), createdAt: null }, PLAN(3, 'C', 'VUNG_NHAT'),
  ] }) } })
  const { plans } = await fetchTripLoadPlans('42')
  expect(plans.map((plan) => plan.createdAt)).toEqual(['2026-12-27T08:12:30.000Z', undefined, undefined])
})
