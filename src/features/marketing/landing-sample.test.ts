import { expect, test } from 'vitest'
import { expandPackages } from '@/domain/cargo'
import { bestPlanMetrics } from '@/lib/plan-metric-rows'
import { runMockCandidates } from '@/services/optimization'
import { DEFAULT_PLAN, firstStopFacts, landingPlans } from './landing-plans'
import { LANDING_PACKAGING, LANDING_REQUEST, LANDING_STOP_COUNT } from './landing-sample.mock'

const run = runMockCandidates(LANDING_REQUEST, { clock: () => 0 })
const plans = landingPlans(LANDING_REQUEST, run.plans)
const total = LANDING_REQUEST.packages.reduce((sum, line) => sum + line.quantity, 0)

/**
 * Khung 3D của trang giới thiệu hiện số của lần chạy thật trên trình duyệt: một lần chạy, ba phương án A · B · C. Test giữ cho chuyến
 * mẫu luôn xếp hết ở cả ba phương án, và cho phương án B (vẽ khi mở trang) là phương án gom theo điểm giao, hàng các điểm không nằm
 * chung đoạn thùng nào. Đổi bộ tối ưu mà chuyến mẫu không còn như vậy thì trang phải đổi theo.
 */
test('one run gives three plans that each pack every package; the plan drawn first keeps the stops apart', () => {
  expect(total).toBe(366)
  expect(plans.map((plan) => [plan.id, plan.objective])).toEqual([['A', 'GON_NHAT'], ['B', 'GOM_DIEM_GIAO'], ['C', 'VUNG_NHAT']])
  for (const { result } of run.plans) {
    expect(result.status).toBe('COMPLETED')
    expect(result.isMockResult).toBe(true)
    expect(result.metrics.placedCount).toBe(total)
    expect(result.unplacedPackages).toEqual([])
  }
  const shown = plans.find((plan) => plan.id === DEFAULT_PLAN)
  expect(shown?.objective).toBe('GOM_DIEM_GIAO')
  expect(shown?.metrics?.stopOverlapCm).toBe(0)
  // Câu "hàng của điểm cuối nằm sâu nhất": đoạn thùng của điểm sau kết thúc trước đoạn của điểm trước
  expect(shown?.metrics?.stops.map((stop) => stop.stop)).toEqual([1, 2, 3, 4])
  const starts = shown?.metrics?.stops.map((stop) => stop.startXCm) ?? []
  expect([...starts].sort((a, b) => b - a)).toEqual(starts)
  expect(new Set(LANDING_REQUEST.packages.map((line) => line.deliveryStop)).size).toBe(LANDING_STOP_COUNT)
  // Mã kiện có thể lọt vào DOM qua nhãn của khung 3D: không chữ có dấu (bản tiếng Anh)
  for (const line of LANDING_REQUEST.packages) expect(line.name).toMatch(/^[\x20-\x7e]+$/)
})

/**
 * Bộ chọn hiện đúng những gì lần chạy cho ra: ba cách xếp khác nhau, mỗi phương án tốt nhất ở chỉ số của mục tiêu nó, và "Tốt nhất" chỉ ở
 * chỉ số mà các phương án khác nhau. Số ở đây là của bộ tối ưu mô phỏng hiện tại; đổi bộ tối ưu thì cập nhật cùng lúc với trang.
 */
test('the three plans really differ: each is the best at its own goal; packages placed tie', () => {
  const layouts = new Set(run.plans.map(({ result }) => JSON.stringify(result.placements.map((p) => [p.packageInstanceId, p.xCm, p.yCm, p.zCm]))))
  expect(layouts.size).toBe(3)
  expect(plans.map(({ metrics }) => [metrics?.usedLengthCm, metrics?.stopOverlapCm, metrics?.weightHeightKgCm])).toEqual([
    [560, 180, 421_920], [580, 0, 421_920], [580, 140, 399_720],
  ])
  const best = bestPlanMetrics(plans)
  expect([...(best.usedLength ?? [])]).toEqual(['A'])
  expect([...(best.stopOverlap ?? [])]).toEqual(['B'])
  expect([...(best.weightHeight ?? [])]).toEqual(['C'])
  expect(best.packed).toBeUndefined()
})

/**
 * Mặt kiện ở hai khung 3D công khai vẽ theo bao bì đã khai. Bao bì đứng ngoài request như ở kho mẫu: chỉ đổi hình, không đổi mã job hay
 * kết quả của lần chạy mẫu.
 */
test('every package of the sample trip declares its packaging, outside the request', () => {
  const ids = expandPackages(LANDING_REQUEST.packages).instances.map((instance) => instance.packageInstanceId)
  expect(Object.keys(LANDING_PACKAGING).sort()).toEqual([...ids].sort())
  // Bốn dòng hàng, không cùng một mặt
  expect(new Set(Object.values(LANDING_PACKAGING)).size).toBeGreaterThanOrEqual(3)
  for (const line of LANDING_REQUEST.packages) expect(Object.keys(line).filter((key) => key.startsWith('packaging'))).toEqual([])
})

test('stop 1 facts are read from each plan: 96 boxes, the stretch they take up and how far the farthest one is from the door', () => {
  const facts = Object.fromEntries(plans.map((plan) => [plan.id, plan.firstStop]))
  expect(facts.A).toMatchObject({ count: 96, span: { startCm: 380, endCm: 560, farthestCm: 220 } })
  expect(facts.B).toEqual({ count: 96, moved: 0, span: { startCm: 400, endCm: 580, farthestCm: 200 } })
  expect(facts.C).toMatchObject({ count: 96, span: { startCm: 340, endCm: 580, farthestCm: 260 } })
})

test('a stop-1 box moved deep into the truck stretches the span to the front wall, and the later-stop boxes in its way must be moved', () => {
  const { result } = plans.find((plan) => plan.id === DEFAULT_PLAN)!
  const target = result.placements.find((p) => p.packageInstanceId.startsWith('SKU-A'))!
  const deep = result.placements.find((p) => p.packageInstanceId.startsWith('SKU-D') && p.xCm === 0 && p.zCm === 0)!
  // Đổi chỗ một kiện của điểm 1 với một kiện sát vách trước của điểm 4 (cùng đáy 40 × 30 không vừa — chỉ hoán vị toạ độ góc)
  const swapped = result.placements.map((p) => p === target ? { ...p, xCm: deep.xCm, yCm: deep.yCm, zCm: deep.zCm }
    : p === deep ? { ...p, xCm: target.xCm, yCm: target.yCm, zCm: target.zCm } : p)
  const facts = firstStopFacts(LANDING_REQUEST, { ...result, placements: swapped })
  expect(facts.span).toMatchObject({ startCm: 0, farthestCm: 600 })
  expect(facts.moved).toBeGreaterThan(0)
})

/** Thẻ chuyến ghi "Thùng 6 m" và bốn điểm giao; cảnh sân kho dựng thùng dài 6 m và bốn làn chờ: chuyến mẫu phải đúng như vậy. */
test('the landing sample trip runs on the 6 m truck with the four stops the page names, on the two axles of the 6 m seed truck', () => {
  expect(LANDING_REQUEST.vehicle.innerLengthCm).toBe(600)
  expect(new Set(LANDING_REQUEST.packages.map((line) => line.deliveryStop)).size).toBe(4)
  expect(LANDING_REQUEST.vehicle.axles?.map((axle) => axle.positionXCm)).toEqual([-100, 400])
})
