import { expect, test } from 'vitest'
import type { OptimizationResult } from '@/domain/models'
import type { PlanMetrics } from '@/domain/plan-metrics'
import { createFormatter } from '@/lib/format'
import { createTranslator } from '@/lib/i18n'
import { HOW_METRICS, howEntries } from './how-entries'

const t = createTranslator('vi')
const format = createFormatter('vi-VN')
const vehicle = { innerLengthCm: 600 }

const metrics: OptimizationResult['metrics'] = {
  totalVehicleVolumeCm3: 36_000_000,
  usedVolumeCm3: 30_000_000,
  volumeUtilizationPercent: 83.3333,
  maxPayloadKg: 5000,
  usedPayloadKg: 4200,
  payloadUtilizationPercent: 84,
  placedCount: 352,
  unplacedCount: 14,
  runtimeMs: 12,
}

const stop = (number: number, startXCm: number, endXCm: number): PlanMetrics['stops'][number] => ({
  stop: number, packageCount: 1, weightKg: 1, volumeCm3: 1, startXCm, endXCm, farthestFromDoorCm: 600 - startXCm, unloadOrder: null,
})

const plan: PlanMetrics = {
  usedLengthCm: 560,
  usedLengthRatio: 560 / 600,
  volumeFill: 30 / 36,
  weightFill: 0.84,
  packedCount: 352,
  totalCount: 366,
  stopOverlapCm: 180,
  weightHeightKgCm: 421_920,
  minSupportRatio: 1,
  stops: [stop(1, 380, 560), stop(2, 0, 400)],
  restraint: null,
  reference: { centerOfGravityCm: { x: 280, y: 120, z: 90 }, frontAxleKg: null, rearAxleKg: null },
}

test('each sentence states the formula with the numbers of the run, in the order asked for', () => {
  const entries = howEntries({ vehicle, metrics, plan }, HOW_METRICS, t, format)
  expect(entries.map((entry) => entry.key)).toEqual(HOW_METRICS)
  expect(entries.map((entry) => entry.label)).toEqual([
    'Kiện xếp được', 'Lấp đầy thể tích', 'Tải trọng đã dùng', 'Chiều dài dùng', 'Chồng lấn điểm giao', 'Chiều cao trọng lượng',
  ])
  expect(Object.fromEntries(entries.map((entry) => [entry.key, entry.text]))).toEqual({
    packed: 'Đếm kiện có chỗ trong thùng: 352 trên 366 kiện của lần chạy.',
    volume: 'Tổng thể tích 352 kiện đã xếp (30,0 m³) ÷ thể tích lòng thùng (36,0 m³) = 83,3%.',
    payload: 'Tổng khối lượng 352 kiện đã xếp (4.200 kg) ÷ tải trọng xe (5.000 kg) = 84,0%.',
    // 560 ÷ 600 = 93,33 %
    usedLength: 'Từ vách trước tới mặt sau của kiện xa nhất (560 cm) ÷ chiều dài thùng (600 cm) = 93,3%. Càng ngắn hàng càng gọn, càng còn chỗ ở cửa sau.',
    stopOverlap: 'Đo đoạn thùng mà hàng của từng điểm giao chiếm, tính từ vách trước: điểm 1 từ 380 tới 560 cm và điểm 2 từ 0 tới 400 cm. Cộng phần mà hai điểm giao liền nhau nằm chung = 180 cm.',
    weightHeight: 'Khối lượng × độ cao đặt của từng kiện, cộng 352 kiện đã xếp = 421.920 kg·cm. Số nhỏ là hàng nặng nằm thấp.',
  })
})

test('a figure the plan does not have gets no sentence: nothing loaded, or a single stop with nothing to overlap', () => {
  const keys = (facts: Parameters<typeof howEntries>[0]) => howEntries(facts, HOW_METRICS, t, format).map((entry) => entry.key)
  expect(keys({ vehicle, metrics: { ...metrics, placedCount: 0, unplacedCount: 366 }, plan: null })).toEqual(['packed', 'volume', 'payload'])
  expect(keys({ vehicle, metrics, plan: { ...plan, stops: [stop(1, 0, 560)], stopOverlapCm: 0 } }))
    .toEqual(['packed', 'volume', 'payload', 'usedLength', 'weightHeight'])
})

test('no sentence names an algorithm, AI or a mock', () => {
  for (const { label, text } of howEntries({ vehicle, metrics, plan }, HOW_METRICS, t, format)) {
    expect(`${label} ${text}`).not.toMatch(/mock|\bAI\b|DBLF|thuật toán/i)
  }
})
