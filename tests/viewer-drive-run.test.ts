import { beforeAll, describe, expect, it } from 'vitest'
import { createDriveRun } from '@/features/viewer3d/drive/drive-run'
import type { ViewerSceneModel } from '@/features/viewer3d/scene-types'
import { sceneBox, seedScene } from '@/test/scene'

let model: ViewerSceneModel

// Dựng seed (một lần chạy tối ưu mẫu) là phần chậm: làm một lần, ngoài giới hạn thời gian của từng test
beforeAll(async () => {
  model = await seedScene()
}, 60_000)

describe('một lượt chạy giả định dựng từ phương án đang xem', () => {
  it('dỡ đúng mọi kiện của phương án, mỗi kiện một lần, theo thứ tự điểm giao', () => {
    const run = createDriveRun({ model, placements: model.placements, still: false })!
    expect(run.stops.map((stop) => stop.stopNumber)).toEqual(model.stops.map((stop) => stop.number))
    const unloaded = run.stops.flatMap((stop) => stop.order)
    expect(unloaded).toHaveLength(model.placements.length)
    expect(new Set(unloaded)).toEqual(new Set(model.placements.map((placement) => placement.id)))
  })

  it('mở ra ở pha đóng cửa của điểm đầu, chờ đủ cả shader lẫn số của chặng đầu rồi mới chạy', () => {
    const { controls } = createDriveRun({ model, placements: model.placements, still: false })!
    expect(controls.getSnapshot()).toEqual({ status: 'preparing', phase: 'shut', stopIndex: 0, unloaded: 0 })
    controls.tick(200)
    expect(controls.time()).toBe(0)
    controls.ready()
    expect(controls.getSnapshot().status).toBe('preparing')
    controls.factsReady()
    expect(controls.getSnapshot().status).toBe('running')
  })

  it('nói rõ khi thứ tự dỡ do màn suy ra, không phải của kết quả', () => {
    expect(createDriveRun({ model, placements: model.placements, still: false })!.suggestedOrder).toBe(false)
    const unordered = model.placements.map((placement) => ({ ...placement, unloadingOrder: 0 }))
    expect(createDriveRun({ model, placements: unordered, still: false })!.suggestedOrder).toBe(true)
  })

  it('giữ nguyên bản chỉnh tay đang xem, không đọc lại chỗ xếp của phương án gốc', () => {
    const forward = model.placements.map((placement) => ({ ...placement, position: { ...placement.position, x: placement.position.x / 2 } }))
    const original = createDriveRun({ model, placements: model.placements, still: false })!
    const edited = createDriveRun({ model, placements: forward, still: false })!
    expect(edited.placements).toBe(forward)
    expect(edited.semantics(edited.controls.getSnapshot(), new Set()).massPlacements).toEqual(forward)
    // Hàng dồn về vách trước: trục sau nhẹ đi ngay từ lúc rời kho.
    expect(edited.sags[0]!.rear).toBeLessThan(original.sags[0]!.rear)
  })

  it('mỗi điểm dỡ hết đúng số kiện của nó; chỉ điểm có kiện chắn mới có đoạn dời kiện ra và đặt lại', () => {
    // Kiện của điểm 1 nằm sau lưng một kiện của điểm 2; hai kiện của điểm 2 không vướng gì.
    const placements = [sceneBox('a', 100, 0, 0, { stop: 1 }), sceneBox('b', 200, 0, 0, { stop: 2 }), sceneBox('c', 200, 50, 0, { stop: 2 })]
    const { controls } = createDriveRun({ model, placements, still: false })!
    const { spans } = controls.timeline
    const span = (phase: string, stopIndex: number) => spans.find((item) => item.phase === phase && item.stopIndex === stopIndex)
    expect([span('clear', 0), span('restore', 0)]).not.toContain(undefined)
    expect([span('clear', 1), span('restore', 1)]).toEqual([undefined, undefined])
    const unloadMs = (stopIndex: number) => span('unload', stopIndex)!.to - span('unload', stopIndex)!.from
    expect(unloadMs(1)).toBeGreaterThan(unloadMs(0))
    controls.seek(span('settle', 0)!.from)
    expect(controls.getSnapshot()).toMatchObject({ stopIndex: 0, unloaded: 1 })
    controls.seek(span('settle', 1)!.from)
    expect(controls.getSnapshot()).toMatchObject({ stopIndex: 1, unloaded: 2 })
  })

  it('giảm chuyển động thì bộ điều khiển là chuỗi cảnh đứng yên', () => {
    expect(createDriveRun({ model, placements: model.placements, still: true })!.controls.still).toBe(true)
  })

  it('không kiện nào trên xe thì không có lượt chạy', () => {
    expect(createDriveRun({ model, placements: [], still: false })).toBeNull()
  })
})
