import { Group, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { SPEC_TRUCK_6M } from '@/domain/fixtures/spec-samples'
import { LAMP } from '@/features/viewer3d/drive/drive-lamps'
import { createDriveStage, leaveBehind, restDrive, ROAD_DROP, writeDriveFrame, writeRoadView } from '@/features/viewer3d/drive/drive-stage'
import { driveTimeline } from '@/features/viewer3d/drive/drive-timeline'
import type { DrivePhase, DriveSpan } from '@/features/viewer3d/drive/drive-types'
import { ROAD_LENGTH, roadPoint } from '@/features/viewer3d/drive/road-geometry'
import { bodyPivot } from '@/features/viewer3d/drive/suspension'
import { groundFootprintOf } from '@/features/viewer3d/scene/ground-footprint'
import { createSceneRig } from '@/features/viewer3d/scene/scene-rig'
import { truckLayout } from '@/features/viewer3d/scene/truck-layout'

const timeline = driveTimeline([{ packages: 6, moved: 0 }, { packages: 4, moved: 2 }])
const pivot = bodyPivot(truckLayout(SPEC_TRUCK_6M))
const level = [0, 1, 2].map(() => ({ front: 0, rear: 0 }))

const spanOf = (phase: DrivePhase, stopIndex = 0): DriveSpan => timeline.spans.find((span) => span.phase === phase && span.stopIndex === stopIndex)!
const middle = ({ from, to }: DriveSpan) => (from + to) / 2

function setup() {
  const rig = createSceneRig()
  rig.body.current = new Group()
  const stage = createDriveStage()
  const write = (ms: number, extra: { still?: boolean; frozenShadows?: boolean } = {}) =>
    writeDriveFrame(rig, stage, { timeline, ms, seconds: 0, still: false, frozenShadows: false, sags: level, pivot, ...extra })
  return { rig, stage, write }
}

describe('Ghi một khung hình của chạy giả định', () => {
  it('khoá bóng đúng lúc xe lăn bánh, mở khoá khi cửa hay kiện chuyển động', () => {
    const { rig, write } = setup()
    const locked = (phase: DrivePhase, stopIndex = 0) => { write(middle(spanOf(phase, stopIndex))); return rig.shadows.locked }
    for (const phase of ['depart', 'cruise', 'corner', 'straight', 'brake'] as const) expect(locked(phase), phase).toBe(true)
    for (const phase of ['shut', 'open', 'unload', 'settle'] as const) expect(locked(phase), phase).toBe(false)
    expect(locked('clear', 1)).toBe(false)
    expect(locked('restore', 1)).toBe(false)
  })

  it('máy yếu thì khoá bóng cả lúc dừng', () => {
    const { rig, write } = setup()
    write(middle(spanOf('unload')), { frozenShadows: true })
    expect(rig.shadows.locked).toBe(true)
  })

  it('con đường hiện dần trong lúc cửa khép ở kho, rồi rõ hẳn tới cuối chuyến', () => {
    const { stage, write } = setup()
    const { uShow } = stage.road
    write(0)
    expect(uShow.value).toBe(0)
    const shut = spanOf('shut')
    write(middle(shut))
    expect(uShow.value).toBeCloseTo(0.5, 6)
    write(shut.to)
    expect(uShow.value).toBe(1)
    write(middle(spanOf('shut', 1)))
    expect(uShow.value).toBe(1)
  })

  it('giảm chuyển động thì con đường có ngay', () => {
    const { stage, write } = setup()
    write(0, { still: true })
    expect(stage.road.uShow.value).toBe(1)
  })

  it('bánh lăn theo quãng đường thật, mặt đường quay vòng trong một đoạn', () => {
    const { rig, stage, write } = setup()
    const { travelM } = write(timeline.durationMs)
    expect(travelM).toBeGreaterThan(30)
    expect(rig.wheels.value).toBe(travelM)
    expect(stage.road.uTravel.value).toBeCloseTo(travelM % ROAD_LENGTH, 6)
    expect(stage.road.uPivot.value.y).toBeCloseTo(pivot.groundY - ROAD_DROP, 6)
  })

  it('thân xe nghiêng khi vào cua, chúi khi phanh, đèn phanh sáng', () => {
    const { rig, stage, write } = setup()
    write(middle(spanOf('corner')))
    expect(Math.abs(rig.body.current!.rotation.x)).toBeGreaterThan(0.005)
    expect(stage.road.uBend.value).not.toBe(0)
    write(middle(spanOf('brake')))
    expect(rig.body.current!.rotation.z).toBeGreaterThan(0.003)
    expect(stage.lamps[LAMP.brake]).toBeGreaterThan(0.5)
  })

  it('thoát chế độ trả xe về đúng chỗ của cảnh nghỉ', () => {
    const { rig, write } = setup()
    write(middle(spanOf('corner')))
    restDrive(rig)
    expect(rig.body.current!.position.toArray()).toEqual([0, 0, 0])
    expect(rig.body.current!.rotation.toArray().slice(0, 3)).toEqual([0, 0, 0])
    expect([rig.wheels.value, rig.door.value, rig.shadows.locked]).toEqual([0, null, false])
  })
})

describe('Chỗ đứng của máy quay so với đường', () => {
  const footprint = groundFootprintOf(SPEC_TRUCK_6M)
  const view = (x: number, z: number) => { const out = new Vector3(); writeRoadView(out, { x, z }, pivot, footprint); return out }

  it('đứng bên nào của xe thì dấu theo bên đó, giữa đường là 0', () => {
    expect(view(-6, pivot.z + 20).x).toBe(1)
    expect(view(-6, pivot.z - 20).x).toBe(-1)
    expect(view(-12, pivot.z).x).toBe(0)
  })

  it('đoạn che khuất gồm cả thân xe lẫn chỗ máy quay', () => {
    const ahead = view(footprint.x0 - 8, 9)
    expect(ahead.y).toBeCloseTo(pivot.x - footprint.x1, 6)
    expect(ahead.z).toBeCloseTo(pivot.x - (footprint.x0 - 8), 6)
    const behind = view(footprint.x1 + 6, 9)
    expect(behind.y).toBeCloseTo(pivot.x - (footprint.x1 + 6), 6)
    expect(behind.z).toBeCloseTo(pivot.x - footprint.x0, 6)
  })
})

describe('Bến xếp dỡ ở lại sau lưng xe', () => {
  it('đi cùng mặt đường: điểm nằm dưới tâm xe lúc xuất phát trùng điểm của đường', () => {
    for (const [travel, bend] of [[0, 1e-4], [7, 1e-4], [16, 0.03], [25, -0.04]] as const) {
      const dock = new Group()
      leaveBehind(dock, pivot, travel, bend)
      dock.updateMatrixWorld()
      const at = new Vector3(pivot.x, 0, pivot.z).applyMatrix4(dock.matrixWorld)
      const road = roadPoint(-travel, 0, bend)
      expect(at.x).toBeCloseTo(pivot.x + road.x, 6)
      expect(at.z).toBeCloseTo(pivot.z + road.z, 6)
    }
  })

  it('đường thẳng thì chỉ lùi về phía đuôi xe, không quay', () => {
    const dock = new Group()
    leaveBehind(dock, pivot, 10, 0)
    expect(dock.position.x).toBeCloseTo(10, 6)
    expect(dock.position.z).toBeCloseTo(0, 6)
    expect(dock.rotation.y).toBeCloseTo(0, 9)
  })
})
