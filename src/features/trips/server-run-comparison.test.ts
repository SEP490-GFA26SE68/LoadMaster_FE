import { describe, expect, test } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import type { LoadPlacement, LoadPlan } from '@/features/optimization/load-plans-backend-api'
import { STOP_COLORS, stopColor } from '@/lib/stops'
import { isIncompletePlan, missingMetricsReason, placedSummary, planLabelText } from './run-plan-cards'
import { serverPlanThumbnail } from './server-plan-thumbnail'

const VEHICLE: VehicleConfig = {
  id: '7', name: 'Xe tải 1,5 tấn', innerLengthCm: 400, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 1500,
  doorWidthCm: 200, doorHeightCm: 200, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
}

const placement = (over: Partial<LoadPlacement> = {}): LoadPlacement => ({
  id: '11', packageId: '301', code: 'PK-301', weightKg: 20, x: 0, y: 0, z: 0, lengthCm: 100, widthCm: 50, heightCm: 40,
  rotationType: 0, step: 1, pinned: false, stopId: '91', stopSequence: 1, ...over,
})

const plan = (over: Partial<LoadPlan> = {}): LoadPlan => ({
  id: '501', tripId: '42', jobId: 'job-1', planType: 'GON_NHAT', complete: true, metrics: null, unfit: null, label: 'A', algorithmName: 'EP_DBLF', runAlgorithm: 'EP_DBLF', computationMs: null,
  name: null, volumePercent: null, payloadPercent: null, approved: false, approvedByName: null, centerOfGravityCm: null,
  frontAxleLoadKg: null, rearAxleLoadKg: null, manuallyEdited: false, stale: false, placements: [placement()], unplaced: [],
  ...over,
})

describe('serverPlanThumbnail', () => {
  test('dựng từ chỗ xếp thật, cm → m, đúng số kiện', () => {
    const thumbnail = serverPlanThumbnail(plan({ placements: [placement(), placement({ id: '12', x: 100, stopSequence: 2 })] }), VEHICLE)
    expect(thumbnail?.container).toStrictEqual({ length: 4, width: 2, height: 2 })
    expect(thumbnail?.boxes.map((box) => [box.x, box.length])).toEqual([[0, 1], [1, 1]])
    expect(thumbnail?.placedCount).toBe(2)
  })

  test('thiếu dữ liệu thì không có ảnh', () => {
    expect(serverPlanThumbnail(plan(), undefined)).toBeNull()
    expect(serverPlanThumbnail(plan(), { ...VEHICLE, innerLengthCm: 0 })).toBeNull()
    expect(serverPlanThumbnail(plan({ placements: [placement({ x: 350 })] }), VEHICLE)).toBeNull()
    expect(serverPlanThumbnail(plan({ placements: [placement({ heightCm: 0 })] }), VEHICLE)).toBeNull()
  })

  test('kiện không còn điểm giao (chuyến đã huỷ) vẫn vẽ đúng chỗ, màu trung tính ngoài tám màu điểm giao', () => {
    const thumbnail = serverPlanThumbnail(plan({ placements: [placement({ stopSequence: null }), placement({ id: '12', x: 100, stopSequence: 2 })] }), VEHICLE)
    expect(thumbnail?.boxes.map((box) => box.x)).toEqual([0, 1])
    const [grey, second] = thumbnail!.boxes.map((box) => box.color)
    expect(grey).toMatch(/^#[0-9a-f]{6}$/i)
    expect(STOP_COLORS).not.toContain(grey!.toUpperCase())
    expect(second).toBe(stopColor(2))
  })

  test('dung sai làm tròn 0,5 cm của máy chủ vẫn vẽ', () => {
    expect(serverPlanThumbnail(plan({ placements: [placement({ x: 300.4 })] }), VEHICLE)).not.toBeNull()
  })
})

const UNPLACED = [{ packageId: '9', code: 'PK-9', reason: null, size: null, weightKg: null }]

describe('thẻ phương án', () => {
  test('số kiện xếp được: một số hay khoảng so với tổng', () => {
    expect(placedSummary([plan(), plan({ id: '2' })])).toStrictEqual({ min: 1, max: 1, total: 1 })
    expect(placedSummary([plan({ placements: [placement(), placement({ id: '12' })] }), plan({ id: '2', unplaced: UNPLACED })]))
      .toStrictEqual({ min: 1, max: 2, total: 2 })
    expect(placedSummary([])).toBeNull()
  })

  test('nhãn của phương án, phương án cũ không nhãn thì ghi mã', () => {
    expect(planLabelText(plan())).toBe('A')
    expect(planLabelText(plan({ label: null }))).toBe('#501')
  })

  test('thiếu kiện: còn kiện chưa xếp, hoặc máy chủ nói chưa đủ', () => {
    expect(isIncompletePlan(plan())).toBe(false)
    expect(isIncompletePlan(plan({ complete: null }))).toBe(false)
    expect(isIncompletePlan(plan({ complete: null, unplaced: UNPLACED }))).toBe(true)
    expect(isIncompletePlan(plan({ complete: false }))).toBe(true)
  })

  test('vì sao không có bảng chỉ số', () => {
    expect(missingMetricsReason(plan({ manuallyEdited: true }))).toBe('edited')
    expect(missingMetricsReason(plan({ placements: [] }))).toBe('empty')
    expect(missingMetricsReason(plan())).toBe('legacy')
  })
})
