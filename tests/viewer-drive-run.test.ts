import { beforeAll, describe, expect, it } from 'vitest'
import { createDriveRun } from '@/features/viewer3d/drive/drive-run'
import type { ViewerSceneModel } from '@/features/viewer3d/scene-types'
import { seedScene } from '@/test/scene'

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
    const edited = model.placements.map((placement, index) => (index === 0 ? { ...placement } : placement))
    expect(createDriveRun({ model, placements: edited, still: false })!.placements).toBe(edited)
  })

  it('giảm chuyển động thì bộ điều khiển là chuỗi cảnh đứng yên', () => {
    expect(createDriveRun({ model, placements: model.placements, still: true })!.controls.still).toBe(true)
  })

  it('không kiện nào trên xe thì không có lượt chạy', () => {
    expect(createDriveRun({ model, placements: [], still: false })).toBeNull()
  })
})
