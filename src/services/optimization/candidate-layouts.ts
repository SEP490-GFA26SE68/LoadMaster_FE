import { gt, lt } from '@/domain/geometry'
import { PLAN_OBJECTIVES, type PlanObjective } from '@/domain/models'
import { stopMetricsOf, stopOverlapCm, usedLengthCm } from '@/domain/plan-metrics'
import { packInput, type MockPlan } from './mock-plan'
import type { OptimizationProgress } from './OptimizationService'
import { packByStop, packWholeLane, type Packed } from './shelf-packer'

/** Bước của trần chiều cao khi tìm cách xếp thấp nhất, cm. */
const HEIGHT_STEP_CM = 5

/** Một cách xếp đã chấm: mỗi mục tiêu so bằng chỉ số của chính nó, hoà thì so độ gọn. */
type Layout = {
  readonly packed: Packed
  readonly usedLengthCm: number
  /** Khoảng cách từ cửa tới kiện nằm sâu nhất của từng điểm giao, theo thứ tự giao. */
  readonly farthestCm: readonly number[]
  readonly stopOverlapCm: number
  /** Tổng khối lượng × độ cao đáy kiện, kg·cm. */
  readonly weightHeightKgCm: number
}

export type ChosenLayout = { readonly objective: PlanObjective; readonly packed: Packed }
/** Trước 0: `a` tốt hơn; 0: hoà. */
type Compare = (a: Layout, b: Layout) => number

function layoutOf({ request, instances }: MockPlan, packed: Packed): Layout {
  const { placements } = packed
  const stops = stopMetricsOf(request.vehicle, placements, instances)
  return {
    packed,
    usedLengthCm: usedLengthCm(placements),
    farthestCm: stops.map(({ farthestFromDoorCm }) => farthestFromDoorCm),
    stopOverlapCm: stopOverlapCm(stops),
    weightHeightKgCm: placements.reduce((sum, { packageInstanceId, zCm }) => sum + (instances.get(packageInstanceId)?.weightKg ?? 0) * zCm, 0),
  }
}

const byNumber = (a: number, b: number) => (lt(a, b) ? -1 : gt(a, b) ? 1 : 0)
/** Gọn: nhiều kiện hơn, rồi chiều dài dùng ngắn hơn, rồi hàng của điểm giao trước gần cửa hơn. */
const byCompactness: Compare = (a, b) => {
  const first = b.packed.placements.length - a.packed.placements.length || byNumber(a.usedLengthCm, b.usedLengthCm)
  if (first !== 0) return first
  const differing = a.farthestCm.findIndex((value, index) => byNumber(value, b.farthestCm[index] ?? value) !== 0)
  return differing < 0 ? 0 : byNumber(a.farthestCm[differing]!, b.farthestCm[differing]!)
}
const COMPARE: Readonly<Record<PlanObjective, Compare>> = {
  GON_NHAT: byCompactness,
  GOM_DIEM_GIAO: (a, b) => byNumber(a.stopOverlapCm, b.stopOverlapCm) || byCompactness(a, b),
  VUNG_NHAT: (a, b) => byNumber(a.weightHeightKgCm, b.weightHeightKgCm) || byCompactness(a, b),
}

/** Cách tốt nhất của danh sách; hoà thì giữ cách đứng trước. */
function best(layouts: readonly Layout[], compare: Compare): Layout {
  return layouts.reduce((kept, layout) => (compare(layout, kept) < 0 ? layout : kept))
}

/** Hai cách xếp đặt mọi kiện vào cùng chỗ, cùng hướng (toạ độ của placement đã làm tròn 0,1 cm). */
function samePlaces(a: Layout, b: Layout): boolean {
  const places = ({ packed }: Layout) => new Map(packed.placements.map((p) => [p.packageInstanceId, `${p.xCm}|${p.yCm}|${p.zCm}|${p.orientation}`]))
  const [first, second] = [places(a), places(b)]
  return first.size === second.size && [...first].every(([id, place]) => second.get(id) === place)
}

/**
 * Các cách xếp thấp: một dải liền, kiện nặng của từng điểm giao xuống sàn trước, dưới một trần chiều cao. Tìm nhị phân trên lưới 5 cm
 * trần thấp nhất mà vẫn xếp đủ kiện — trần không thể thấp hơn thể tích hàng chia diện tích sàn. Trả mọi lượt đã thử; lượt đầu (trần là
 * nóc thùng) đã thiếu kiện thì thôi.
 */
function lowLayouts(plan: MockPlan, onProgress: PackProgress): Packed[] {
  const { vehicle, settings } = plan.request
  const rank = new Map(plan.lifo.map(({ packageInstanceId }, index) => [packageInstanceId, index]))
  const instances = plan.lifo.toSorted((a, b) =>
    (settings.enforceLifo ? b.deliveryStop - a.deliveryStop : 0) || b.weightKg - a.weightKg || rank.get(a.packageInstanceId)! - rank.get(b.packageInstanceId)!)
  const pack = (maxHeightCm: number, report?: PackProgress) => packWholeLane({ ...packInput(plan, instances), lowCenterOfGravity: true, maxHeightCm, onProgress: report })
  const tried = [pack(vehicle.innerHeightCm, onProgress)]
  if (tried[0]!.unplaced.length > 0) return tried
  const volumeCm3 = instances.reduce((sum, { lengthCm, widthCm, heightCm }) => sum + lengthCm * widthCm * heightCm, 0)
  let tooLow = Math.ceil(volumeCm3 / (vehicle.innerLengthCm * vehicle.innerWidthCm) / HEIGHT_STEP_CM) - 1
  let enough = Math.ceil(vehicle.innerHeightCm / HEIGHT_STEP_CM)
  while (enough - tooLow > 1) {
    const middle = Math.floor((enough + tooLow) / 2)
    const packed = pack(middle * HEIGHT_STEP_CM)
    tried.push(packed)
    if (packed.unplaced.length > 0) tooLow = middle
    else enough = middle
  }
  return tried
}

type PackProgress = ((progress: OptimizationProgress) => void) | undefined
type LayoutOptions = {
  readonly clock: () => number
  /** Nơi nhận tiến trình của lượt xếp phục vụ một mục tiêu. */
  readonly report: (objective: PlanObjective) => PackProgress
}

/**
 * Các phương án của một lần chạy: dựng vài cách xếp trên cùng request — dồn sát, mỗi điểm giao một dải, xếp thấp — rồi mỗi mục tiêu lấy
 * cách tốt nhất trong **mọi** cách xếp đủ kiện. Mục tiêu nào chọn trúng cách xếp đã thuộc phương án trước thì không có phương án riêng,
 * nên một lần chạy ra một tới ba phương án. Không cách nào đủ kiện thì chỉ còn một phương án: cách xếp được nhiều kiện nhất.
 *
 * `packMs` là thời gian dựng các cách xếp.
 */
export function chooseLayouts(plan: MockPlan, { clock, report }: LayoutOptions): { chosen: ChosenLayout[]; packMs: number } {
  const startedAt = clock()
  const packed = [
    packWholeLane({ ...packInput(plan, plan.request.settings.enforceLifo ? plan.lifo : plan.chosen), onProgress: report('GON_NHAT') }),
    packByStop({ ...packInput(plan, plan.lifo), onProgress: report('GOM_DIEM_GIAO') }),
    ...lowLayouts(plan, report('VUNG_NHAT')),
  ]
  const layouts = packed.map((item) => layoutOf(plan, item))
  const complete = layouts.filter((layout) => layout.packed.unplaced.length === 0)
  const chosen: { objective: PlanObjective; layout: Layout }[] = []
  if (complete.length === 0) chosen.push({ objective: 'GON_NHAT', layout: best(layouts, byCompactness) })
  else {
    for (const objective of PLAN_OBJECTIVES) {
      const layout = best(complete, COMPARE[objective])
      if (!chosen.some((item) => samePlaces(item.layout, layout))) chosen.push({ objective, layout })
    }
  }
  return { chosen: chosen.map(({ objective, layout }) => ({ objective, packed: layout.packed })), packMs: clock() - startedAt }
}
