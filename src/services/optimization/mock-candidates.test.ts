import { expect, test } from 'vitest'
import { SPEC_CARTON_A } from '@/domain/fixtures/spec-samples'
import { optimizationResultSchema, type CargoPackage, type OptimizationRequest, type OptimizationResult } from '@/domain/models'
import { planMetricsOf } from '@/domain/plan-metrics'
import { expandPackages } from '@/domain/cargo'
import { handleWorkerRequest, MockOptimizationService, runMockCandidates, type CandidateProgress, type WorkerResponse } from '@/services/optimization'
import { EMPTY_TRUCK_6M } from '@/test/placements'

/** Khối 100 cm chỉ có một hướng đặt; chồng được một khối lên trên (cao thùng 250 cm). */
function cubes(id: string, quantity: number, weightKg: number, deliveryStop: number, stackable = true): CargoPackage {
  return {
    ...SPEC_CARTON_A, id, name: id, lengthCm: 100, widthCm: 100, heightCm: 100, weightKg, quantity, allowedOrientations: ['LWH'],
    stackable, maxTopLoadKg: stackable ? 200 : 0, maxStackCount: undefined, deliveryStop, mustLoad: false,
  }
}

/** Thùng 600 × 240 × 250 cm: sàn chứa hai khối theo chiều rộng, hai tầng. Điểm 2 (giao sau) 3 × 100 kg, điểm 1 (giao trước) 1 × 30 kg. */
const REQUEST: OptimizationRequest = {
  vehicle: EMPTY_TRUCK_6M,
  packages: [cubes('LIGHT', 1, 30, 1), cubes('HEAVY', 3, 100, 2)],
  settings: { method: 'MOCK', timeLimitSeconds: 10, randomSeed: 7, enforceLifo: true, prioritizeLowCenterOfGravity: false },
}

function withPackages(...packages: CargoPackage[]): OptimizationRequest {
  return { ...REQUEST, packages }
}

function run(request: OptimizationRequest = REQUEST) {
  return runMockCandidates(request, { clock: () => 0 })
}

/** Các chỗ `x,y,z` mà kiện của từng dòng chiếm — kiện cùng dòng giống hệt nhau nên kiện nào ở chỗ nào không quan trọng. */
function spots(result: OptimizationResult): Record<string, string[]> {
  const of = (id: string) => result.placements.filter(({ packageInstanceId }) => packageInstanceId.startsWith(`${id}-`)).map(({ xCm, yCm, zCm }) => [xCm, yCm, zCm].join()).toSorted()
  return { HEAVY: of('HEAVY'), LIGHT: of('LIGHT') }
}

/** Ba chỉ số quyết định phương án: chiều dài dùng, chồng lấn giữa các điểm giao, tổng khối lượng × cao độ đáy. */
function figures(result: OptimizationResult, request: OptimizationRequest = REQUEST) {
  const metrics = planMetricsOf({ vehicle: request.vehicle, placements: result.placements, instances: expandPackages(request.packages).instances })
  return metrics && [metrics.usedLengthCm, metrics.stopOverlapCm, metrics.weightHeightKgCm]
}

test('one job returns plans A, B, C in order, each a completed mock result under its own job id', () => {
  const { jobId, plans } = run()
  expect(plans.map(({ objective, result }) => ({
    objective, jobId: result.jobId, status: result.status, isMockResult: result.isMockResult, method: result.method,
    valid: optimizationResultSchema.safeParse(result).success, placed: result.metrics.placedCount, unplaced: result.unplacedPackages,
  }))).toStrictEqual([
    { objective: 'GON_NHAT', jobId: `${jobId}-A`, status: 'COMPLETED', isMockResult: true, method: 'MOCK', valid: true, placed: 4, unplaced: [] },
    { objective: 'GOM_DIEM_GIAO', jobId: `${jobId}-B`, status: 'COMPLETED', isMockResult: true, method: 'MOCK', valid: true, placed: 4, unplaced: [] },
    { objective: 'VUNG_NHAT', jobId: `${jobId}-C`, status: 'COMPLETED', isMockResult: true, method: 'MOCK', valid: true, placed: 4, unplaced: [] },
  ])
  expect(jobId).toMatch(/^MOCK-7-[0-9a-f]{8}$/)
})

test('the tightest plan uses the shortest length of the box, stacking wherever it can', () => {
  const [plan] = run().plans
  expect(spots(plan!.result)).toStrictEqual({ HEAVY: ['0,0,0', '0,0,100', '0,100,0'], LIGHT: ['0,100,100'] })
  // hai điểm cùng chiếm 0..100; đáy 100 cm: 100 kg × 100 + 30 kg × 100
  expect(figures(plan!.result)).toStrictEqual([100, 100, 13_000])
})

test('the plan grouped by stop keeps the lengths of the two stops apart, the first delivery nearest the door', () => {
  const plan = run().plans[1]
  expect(spots(plan!.result)).toStrictEqual({ HEAVY: ['0,0,0', '0,0,100', '0,100,0'], LIGHT: ['100,0,0'] })
  expect(figures(plan!.result)).toStrictEqual([200, 0, 10_000])
})

test('the steadiest plan keeps the weight on the floor', () => {
  const plan = run().plans[2]
  expect(spots(plan!.result)).toStrictEqual({ HEAVY: ['0,0,0', '0,100,0', '100,0,0'], LIGHT: ['100,100,0'] })
  expect(figures(plan!.result)).toStrictEqual([200, 100, 0])
})

test('plans load the same cargo: same volume and payload, only the layout differs', () => {
  const metrics = run().plans.map(({ result }) => [result.metrics.usedVolumeCm3, result.metrics.usedPayloadKg])
  expect(metrics).toStrictEqual([[4_000_000, 330], [4_000_000, 330], [4_000_000, 330]])
})

test('layouts that come out identical are one plan, not three copies', () => {
  // Bốn khối mỗi điểm, không khối nào chồng được: chỉ có một cách xếp sát vách trước
  const { plans } = run(withPackages(cubes('LIGHT', 4, 30, 1, false), cubes('HEAVY', 4, 100, 2, false)))
  expect(plans.map(({ objective, result }) => [objective, result.jobId.at(-1), result.metrics.placedCount])).toStrictEqual([['GON_NHAT', 'A', 8]])
})

test('labels follow the order of the run: with one stop the steadiest plan is B', () => {
  const single = withPackages(cubes('BOX', 3, 100, 1))
  const { plans } = run(single)
  expect(plans.map(({ objective, result }) => [objective, result.jobId.at(-1), figures(result, single)])).toStrictEqual([
    ['GON_NHAT', 'A', [100, 0, 10_000]],
    ['VUNG_NHAT', 'B', [200, 0, 0]],
  ])
})

test('cargo that does not fit gives a single plan that says which package is left behind', () => {
  // Sàn chứa 12 khối
  const { plans } = run(withPackages(cubes('BOX', 13, 10, 1, false)))
  expect(plans.map(({ objective, result }) => [objective, result.status, result.metrics.placedCount, result.unplacedPackages.length])).toStrictEqual([
    ['GON_NHAT', 'COMPLETED', 12, 1],
  ])
})

test('same request and seed give the same plans; a fake clock makes the run times deterministic', () => {
  const timed = () => {
    let now = 0
    return runMockCandidates(REQUEST, { clock: () => (now += 5) })
  }
  expect(timed()).toStrictEqual(timed())
  expect(run()).toStrictEqual(run())
  expect(run().plans.map(({ result }) => result.metrics.runtimeMs)).toStrictEqual([0, 0, 0])
  expect(timed().plans.every(({ result }) => result.metrics.runtimeMs > 0)).toBe(true)
})

test('a request the mock cannot run fails as one plan', () => {
  const broken = { ...REQUEST, vehicle: { ...EMPTY_TRUCK_6M, innerLengthCm: -1 } }
  expect(run(broken).plans.map(({ objective, result }) => [objective, result.status, result.placements.length, result.metrics.unplacedCount])).toStrictEqual([
    ['GON_NHAT', 'FAILED', 0, 0],
  ])
})

test('progress is reported for each of the three layouts tried, up to every instance', () => {
  const seen: CandidateProgress[] = []
  runMockCandidates(REQUEST, { clock: () => 0, onProgress: (progress) => seen.push(progress) })
  expect(seen).toStrictEqual([
    { objective: 'GON_NHAT', placed: 4, total: 4 },
    { objective: 'GOM_DIEM_GIAO', placed: 4, total: 4 },
    { objective: 'VUNG_NHAT', placed: 4, total: 4 },
  ])
})

test('the service and the worker handler return the same plans as the pure mock', async () => {
  const fromService = await new MockOptimizationService(() => 0).optimizeCandidates(REQUEST)
  const posted: WorkerResponse[] = []
  handleWorkerRequest({ type: 'start-candidates', request: REQUEST }, (response) => posted.push(response))
  const last = posted.at(-1)
  const stripTime = (result: OptimizationResult) => ({ ...result, metrics: { ...result.metrics, runtimeMs: 0 } })
  expect(fromService).toStrictEqual(run())
  expect(last?.type === 'candidates' ? last.run.plans.map(({ result }) => stripTime(result)) : undefined).toStrictEqual(run().plans.map(({ result }) => result))
  expect(posted.filter(({ type }) => type === 'candidate-progress')).toHaveLength(3)
})
