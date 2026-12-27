import { describe, expect, test } from 'vitest'
import type { VehicleConfig } from '@/domain/models'
import type { BackendLoadPlan } from './backend-optimization-api'
import { jobPlansOf } from './load-plans-backend-api'
import { serverFinaleCards } from './server-finale'

const VEHICLE: VehicleConfig = {
  id: '3', name: 'Xe tải 1,5 tấn', innerLengthCm: 400, innerWidthCm: 200, innerHeightCm: 200, maxPayloadKg: 1500,
  doorWidthCm: 200, doorHeightCm: 200, doorPosition: 'REAR', clearanceCm: 0, obstacles: [],
}

const placed = (id: number) => ({
  id, packageId: 300 + id, packageCode: `PK-${id}`, weightKg: 20, posX: 0, posY: 0, posZ: 40 * id,
  packedLength: 100, packedWidth: 50, packedHeight: 40, stepSequence: id + 1, stopId: 91, stopSequence: 1,
})

/** Thân thô của `GET …/plans`, đúng dạng hành động tối ưu giữ lại. */
const raw = (over: Record<string, unknown> = {}): BackendLoadPlan => ({
  id: 501, tripId: 42, jobUuid: 'job-1', candidateLabel: 'A', planType: 'GON_NHAT', volumeUtilization: 0.5,
  placements: [placed(0), placed(1)], unplaced: [], ...over,
}) as unknown as BackendLoadPlan

describe('cảnh kết của lần chạy máy chủ', () => {
  test('mỗi phương án một thẻ theo thứ tự A · B · C, số kiện và phần trăm của chính nó', () => {
    const plans = jobPlansOf([
      raw({ id: 502, candidateLabel: 'B', planType: 'GOM_DIEM_GIAO', volumeUtilization: 0.25, placements: [placed(0)], unplaced: [{ packageId: 9 }] }),
      raw(),
    ])!
    const cards = serverFinaleCards(plans, VEHICLE)
    expect(cards.map((card) => [card.label, card.objective, card.placed, card.total, card.volumePercent])).toEqual([
      ['A', 'GON_NHAT', 2, 2, 50],
      ['B', 'GOM_DIEM_GIAO', 1, 2, 25],
    ])
    expect(cards[0]?.thumbnail?.boxes).toHaveLength(2)
  })

  test('chưa biết xe thì thẻ chỉ có số, không có hình', () => {
    expect(serverFinaleCards(jobPlansOf([raw()])!, undefined)[0]?.thumbnail).toBeNull()
  })

  test('chỗ xếp thiếu số đo thì không đổi được; không kiện nào có chỗ thì không có thẻ nào', () => {
    expect(jobPlansOf([raw({ placements: [{ id: 1, packageId: 2 }] })])).toBeNull()
    expect(serverFinaleCards(jobPlansOf([raw({ placements: null })])!, VEHICLE)).toEqual([])
  })
})
