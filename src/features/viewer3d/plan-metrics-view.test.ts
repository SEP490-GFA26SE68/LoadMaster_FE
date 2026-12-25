import { describe, expect, test } from 'vitest'
import { seedScene } from '@/test/scene'
import { planMetricsView } from './plan-metrics-view'
import type { SavedPlanMetrics, ViewerSceneModel } from './scene-types'
import { createViewerDraft, patchPlacement, resolveEffectiveScene } from './viewer-draft'

/** Bảng chỉ số của bản đang xem ở Planner: kho mẫu tính tại chỗ, máy chủ dùng số đã lưu. */
const moveFirst = (scene: ViewerSceneModel) => {
  const first = scene.placements[0]!
  return resolveEffectiveScene(scene, patchPlacement(scene, createViewerDraft(), first.id, { position: { ...first.position, x: first.position.x + 1 } })).placements
}

describe('planMetricsView', () => {
  test('kho mẫu: số tính từ chính các chỗ xếp đang xem, đổi theo bản đang chỉnh tay', async () => {
    const scene = await seedScene()
    const saved = planMetricsView(scene, scene.placements)
    expect([saved.absence, saved.savedOnly, saved.metrics?.packedCount]).toEqual([null, false, scene.placements.length])
    // Bản duyệt của chuyến mẫu là phương án Gom theo điểm giao: không đoạn thùng nào hai điểm nằm chung
    expect(saved.metrics?.stopOverlapCm).toBe(0)
    expect(saved.looseById.size).toBe(saved.metrics?.restraint?.looseCount)

    const deepest = scene.placements.toSorted((a, b) => a.position.x - b.position.x)[0]!
    const draft = patchPlacement(scene, createViewerDraft(), deepest.id, { position: { ...deepest.position, x: 620 } })
    const edited = planMetricsView(scene, resolveEffectiveScene(scene, draft).placements)
    expect(edited.savedOnly).toBe(false)
    expect(edited.metrics?.usedLengthCm).toBe(620 + deepest.lengthCm)
  })

  test('máy chủ: giữ số đã lưu; dời kiện thì nói số chưa tính phần đang chỉnh và kiện đó thôi mang nhãn dễ đổ, dễ trượt', async () => {
    const scene = await seedScene()
    const [first, second] = scene.placements
    const metrics = planMetricsView(scene, scene.placements).metrics!
    const savedMetrics: SavedPlanMetrics = {
      absence: null,
      metrics: { ...metrics, restraint: { ...metrics.restraint!, packages: [first!, second!].map(({ id }) => ({ packageInstanceId: id, tipsWhen: ['BRAKING'], slidesWhen: [] })) } },
    }
    const server: ViewerSceneModel = { ...scene, savedMetrics }
    expect([...planMetricsView(server, server.placements).looseById.keys()]).toEqual([first!.id, second!.id])
    const edited = planMetricsView(server, moveFirst(server))
    expect([edited.metrics, edited.savedOnly]).toEqual([savedMetrics.metrics, true])
    expect([...edited.looseById.keys()]).toEqual([second!.id])
  })

  test('không có số thì nói vì sao, không tính thay máy chủ', async () => {
    const scene = await seedScene()
    const legacy: ViewerSceneModel = { ...scene, savedMetrics: { metrics: null, absence: 'legacy' } }
    expect(planMetricsView(legacy, moveFirst(legacy))).toEqual({ metrics: null, absence: 'legacy', savedOnly: false, looseById: new Map() })
    expect(planMetricsView(scene, [])).toEqual({ metrics: null, absence: 'empty', savedOnly: false, looseById: new Map() })
  })
})
