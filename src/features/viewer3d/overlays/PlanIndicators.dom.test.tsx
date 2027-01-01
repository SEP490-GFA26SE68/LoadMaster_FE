import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { PlanMetrics, PlanStopMetrics } from '@/domain/plan-metrics'
import { I18nProvider } from '@/lib/i18n'
import type { PlanMetricsView } from '../plan-metrics-view'
import type { SceneStop } from '../scene-input'
import { RestraintPanel, StopMetricsPanel } from './PlanIndicators'

/** Seam: hai ô "Theo điểm giao" và "Ổn định khi phanh và vào cua" của hộp Chi tiết Planner. */
const STOPS: SceneStop[] = [
  { number: 1, name: 'Co.opmart Bình Dương', packageCount: 2 },
  { number: 2, name: 'Bách Hoá Xanh Dĩ An', packageCount: 8 },
]
const stopOf = (over: Partial<PlanStopMetrics>): PlanStopMetrics => ({
  stop: 1, packageCount: 2, weightKg: 40, volumeCm3: 400_000, startXCm: 300, endXCm: 459, farthestFromDoorCm: 220, unloadOrder: ['A-02', 'A-01'], ...over,
})
const METRICS: PlanMetrics = {
  usedLengthCm: 459, usedLengthRatio: 0.74, volumeFill: 0.61, weightFill: 0.4, packedCount: 10, totalCount: 10, stopOverlapCm: 12.5,
  weightHeightKgCm: 123_456, minSupportRatio: 0.82,
  stops: [stopOf({}), stopOf({ stop: 2, packageCount: 8, startXCm: 0, endXCm: 312.5, farthestFromDoorCm: 520, unloadOrder: ['B-1', 'B-2', 'B-3', 'B-4', 'B-5', 'B-6', 'B-7', 'B-8'] })],
  restraint: { looseCount: 2, tipCount: 1, slideCount: 2, packages: [], brakingG: 0.8, corneringG: 0.5, friction: 0.3, maxGapCm: 15, frictionAssumed: true },
  reference: { centerOfGravityCm: null, frontAxleKg: null, rearAxleKg: null },
}
const view = (over: Partial<PlanMetricsView> = {}): PlanMetricsView => ({ metrics: METRICS, absence: null, savedOnly: false, looseById: new Map(), ...over })

const show = (panel: React.ReactElement, name: string) => {
  render(<I18nProvider>{panel}</I18nProvider>)
  return within(screen.getByRole('region', { name }))
}
const stopPanel = (plan: PlanMetricsView, isMockResult = true) => show(<StopMetricsPanel plan={plan} stops={STOPS} isMockResult={isMockResult} />, 'Theo điểm giao')
const restraintPanel = (plan: PlanMetricsView) => show(<RestraintPanel plan={plan} isMockResult={false} />, 'Ổn định khi phanh và vào cua')

test('each stop has its package count, its stretch of the truck, its farthest package and its unloading order', () => {
  const panel = stopPanel(view())
  const [first, second] = panel.getAllByRole('listitem')
  expect(within(first!).getByText('Điểm 1 · Co.opmart Bình Dương')).toBeInTheDocument()
  expect(within(first!).getByText('2 kiện · 40 kg')).toBeInTheDocument()
  expect(within(first!).getByText('Đoạn thùng 300 cm – 459 cm từ vách trước')).toBeInTheDocument()
  expect(within(first!).getByText('Kiện xa cửa nhất cách cửa 220 cm')).toBeInTheDocument()
  expect(within(first!).getByText('Thứ tự dỡ: A-02, A-01')).toBeInTheDocument()
  // Điểm nhiều kiện: chỉ ghi sáu mã đầu
  expect(within(second!).getByText('Thứ tự dỡ: B-1, B-2, B-3, B-4, B-5, B-6 và 2 kiện nữa')).toBeInTheDocument()
  expect(panel.getByText('Hàng của các điểm giao nằm chung 12,5 cm chiều dài thùng.')).toBeInTheDocument()
  expect(panel.getByText('MOCK RESULT')).toBeInTheDocument()
})

test('a stop without a straight way out says so, and stops that share no length say so', () => {
  const panel = stopPanel(view({ metrics: { ...METRICS, stopOverlapCm: 0, stops: [stopOf({ unloadOrder: null })] } }), false)
  expect(panel.getByText('Không có thứ tự dỡ thẳng ra cửa cho mọi kiện của điểm này.')).toBeInTheDocument()
  expect(panel.getByText('Hàng của mỗi điểm giao nằm một đoạn thùng riêng.')).toBeInTheDocument()
  expect(panel.queryByText('MOCK RESULT')).not.toBeInTheDocument()
})

test('a plan without metrics gives the reason and no figure at all', () => {
  const panel = stopPanel(view({ metrics: null, absence: 'edited' }))
  expect(panel.getByText('Phương án đã chỉnh tay nên không có bảng chỉ số.')).toBeInTheDocument()
  expect(panel.queryByText(/\d/)).not.toBeInTheDocument()
  expect(panel.queryByText('MOCK RESULT')).not.toBeInTheDocument()
})

test('stability has two separate counts, the assumed friction, and says it does not block approval', () => {
  const panel = restraintPanel(view())
  expect(panel.getAllByRole('listitem').map((item) => item.textContent)).toStrictEqual(['1 kiện dễ đổ', '2 kiện dễ trượt'])
  expect(panel.getByText(/Hệ số ma sát 0,3 là giả định/)).toBeInTheDocument()
  expect(panel.getByText(/không chặn duyệt/)).toBeInTheDocument()
})

test('a plan whose stability was not checked says so instead of showing zeros; a saved plan being edited says whose figures these are', () => {
  const panel = restraintPanel(view({ metrics: { ...METRICS, restraint: null }, savedOnly: true }))
  expect(panel.getByText('Phương án này chưa được kiểm ổn định khi phanh và vào cua.')).toBeInTheDocument()
  expect(panel.getByText('Chỉ số của phương án đã lưu, chưa tính phần đang chỉnh tay.')).toBeInTheDocument()
  expect(panel.queryByRole('list')).not.toBeInTheDocument()
})
