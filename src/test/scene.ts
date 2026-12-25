import { createBenchmarkInput } from '@/features/viewer3d/benchmark.mock'
import type { BenchmarkCount, BenchmarkStopCount } from '@/features/viewer3d/benchmark-url'
import { adaptResult, type ScenePlacement, type ViewerSceneModel } from '@/features/viewer3d/scene-input'
import { createMockDb } from '@/lib/mock-db'

/** Scene cm của fixture benchmark, dựng đúng đường Planner dùng (`adaptResult`); `splitStops` chia hàng theo chừng đó điểm giao. */
export function benchmarkScene(count: BenchmarkCount, splitStops?: BenchmarkStopCount): ViewerSceneModel {
  const input = createBenchmarkInput(count, splitStops)
  return adaptResult({ trip: input.trip, revision: input, packaging: input.packaging })
}

/** Scene cm của revision đã duyệt trong seed (chuyến TRIP-2026-0914) — dữ liệu Planner mở mặc định. */
export function seedScene(): Promise<ViewerSceneModel> {
  return approvedScene('TRIP-2026-0914')
}

/** Scene cm của revision đã duyệt mới nhất của một chuyến seed, như Planner mở chuyến đó. */
export async function approvedScene(tripId: string): Promise<ViewerSceneModel> {
  const db = createMockDb()
  const trip = await db.getTrip(tripId)
  const approved = (await db.listRevisions(trip.id)).findLast((revision) => revision.approvedAt !== undefined)
  if (!approved) throw new Error(`seed has no approved revision for ${tripId}`)
  return adaptResult({ trip, revision: approved })
}

/** Fixture đo khai đủ bao bì và loại hàng; khối dùng cho test hình học thì để trơn, test nào cần thì đưa vào `extra`. */
const { packaging: _packaging, handlingClass: _handlingClass, keepUpright: _keepUpright, ...TEMPLATE } = benchmarkScene(132).placements[0]!

/** Khối lập phương 10 cm dùng cho test hình học editor/operations; `extra` ghi đè trường bất kỳ. */
export function sceneBox(id: string, x = 0, y = 0, z = 0, extra: Partial<ScenePlacement> = {}): ScenePlacement {
  return {
    ...TEMPLATE,
    id,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 10,
    weightKg: 10,
    stop: 1,
    fragile: false,
    pinned: false,
    orientation: 'LWH',
    position: { x, y, z },
    ...extra,
  }
}
