import { describe, expect, test } from 'vitest'
import { axleLoadsOf } from '@/domain/metrics'
import { restraintOf } from '@/domain/plan-metrics'
import { driveCargo } from '@/features/viewer3d/drive/drive-cargo'
import { driveStops, legFacts, type DriveCargo } from '@/features/viewer3d/drive/drive-facts'
import { cargoCenterOfMass } from '@/features/viewer3d/operations/operations-model'
import { toPackagePlacement } from '@/features/viewer3d/operations/unloading'
import type { ScenePlacement } from '@/features/viewer3d/scene-types'
import { benchmarkScene, sceneBox, seedScene } from '@/test/scene'

const stop = (number: number, packageCount = 1) => ({ number, name: `Điểm ${number}`, packageCount })
const template = benchmarkScene(132)
const cargoOf = (placements: ScenePlacement[], stops = [stop(1), stop(2), stop(3)]): DriveCargo => ({ vehicle: template.vehicle, stops, placements })

/** Kiểm độc lập với lưới của domain: kiện có vướng vật nào trên đường thẳng ra cửa không. */
const inTheWay = (target: ScenePlacement, others: readonly ScenePlacement[]) => others.filter((other) => other.id !== target.id &&
  other.position.x + other.lengthCm > target.position.x + target.lengthCm + 0.01 &&
  other.position.y < target.position.y + target.widthCm - 0.01 && other.position.y + other.widthCm > target.position.y + 0.01 &&
  other.position.z < target.position.z + target.heightCm - 0.01 && other.position.z + other.heightCm > target.position.z + 0.01)

const scenes = [['phương án mẫu', seedScene], ['132 kiện, bốn điểm', async () => template], ['300 kiện, tám điểm', async () => benchmarkScene(300, 8)]] as const

describe.each(scenes)('dỡ hàng dọc tuyến: %s', (_name, scene) => {
  test('mọi kiện xuống xe đúng một lần, ở đúng điểm của nó, theo thứ tự giao', async () => {
    const model = await scene()
    const cargo = driveCargo(model, model.placements)
    const stops = driveStops(cargo)
    expect(stops.map(({ stopIndex }) => stopIndex)).toEqual(stops.map((_, i) => i))
    expect(stops.map(({ stopNumber }) => stopNumber)).toEqual([...stops.map(({ stopNumber }) => stopNumber)].sort((a, b) => a - b))
    expect(stops.flatMap(({ order }) => order).sort()).toEqual(model.placements.map(({ id }) => id).sort())
    const byId = new Map(model.placements.map((p) => [p.id, p]))
    for (const { order, stopNumber } of stops) for (const id of order) expect(byId.get(id)?.stop).toBe(stopNumber)
  })

  test('không kiện nào đi xuyên kiện còn trên xe; kiện chắn là hàng của điểm sau', async () => {
    const model = await scene()
    const byId = new Map(model.placements.map((p) => [p.id, p]))
    const aboard = new Set(model.placements.map(({ id }) => id))
    for (const { order, movedIds, stuckIds, stopNumber } of driveStops(driveCargo(model, model.placements))) {
      for (const id of movedIds) expect(byId.get(id)!.stop).toBeGreaterThan(stopNumber)
      for (const id of movedIds) aboard.delete(id)
      const stuck = new Set(stuckIds)
      const left = () => [...aboard].map((id) => byId.get(id)!)
      for (const id of movedIds) if (!stuck.has(id)) expect(inTheWay(byId.get(id)!, left())).toEqual([])
      for (const id of order) {
        if (!stuck.has(id)) expect(inTheWay(byId.get(id)!, left())).toEqual([])
        aboard.delete(id)
      }
      for (const id of movedIds) aboard.add(id)
    }
    expect(aboard.size).toBe(0)
  })
})

describe('kiện chắn và kiện kẹt', () => {
  test('kiện giao sau nằm sau lưng thì được dời ra', () => {
    const [target, blocker] = [sceneBox('a', 100, 0, 0, { stop: 1 }), sceneBox('b', 200, 0, 0, { stop: 2 })]
    const [first, second] = driveStops(cargoOf([target, blocker]))
    expect(first).toMatchObject({ order: ['a'], movedIds: ['b'], stuckIds: [] })
    expect(second).toMatchObject({ stopIndex: 1, stopNumber: 2, order: ['b'], movedIds: [] })
  })
  test('kiện cùng điểm còn đứng chắn thì kiện dỡ trước mờ tại chỗ, không đi xuyên', () => {
    const early = sceneBox('early', 100, 0, 0, { unloadingOrder: 1 }), late = sceneBox('late', 200, 0, 0, { unloadingOrder: 2 })
    expect(driveStops(cargoOf([early, late]))[0]).toMatchObject({ order: ['early', 'late'], movedIds: [], stuckIds: ['early'] })
  })
  test('điểm không có kiện nào thì xe không ghé', () => {
    const stops = driveStops(cargoOf([sceneBox('a', 0, 0, 0, { stop: 1 }), sceneBox('c', 50, 50, 0, { stop: 3 })]))
    expect(stops.map(({ stopIndex, stopNumber, stopName }) => [stopIndex, stopNumber, stopName])).toEqual([[0, 1, 'Điểm 1'], [1, 3, 'Điểm 3']])
  })
  test('phương án chưa có thứ tự dỡ vẫn chạy được theo thứ tự suy ra', () => {
    const placements = template.placements.map((p) => ({ ...p, unloadingOrder: 0 }))
    const stops = driveStops({ ...driveCargo(template, placements) })
    expect(stops.flatMap(({ order }) => order)).toHaveLength(placements.length)
  })
})

describe('số của từng chặng', () => {
  test('chặng 1 là số của cả xe; chặng sau tính trên hàng còn lại', async () => {
    const model = await seedScene()
    const cargo = driveCargo(model, model.placements)
    const stops = driveStops(cargo)
    let left = [...model.placements]
    for (const { stopIndex, order } of stops) {
      const facts = legFacts(cargo, stops, stopIndex)
      const mass = cargoCenterOfMass(left)!
      expect(facts).toEqual({
        stopIndex, onBoard: left.length, centerOfMass: mass,
        axles: axleLoadsOf(model.vehicle, { totalKg: mass.weightKg, centerXCm: mass.position.x }),
        restraint: restraintOf(model.vehicle, left.map(toPackagePlacement)),
      })
      const gone = new Set(order)
      left = left.filter(({ id }) => !gone.has(id))
    }
    expect(left).toEqual([])
  })
  test('phương án của máy chủ: chặng 1 lấy số đã lưu, dời kiện rồi thì tính lại', () => {
    const [a, b] = [sceneBox('a', 0, 0, 0), sceneBox('b', 0, 50, 0)]
    const saved = { ...restraintOf(template.vehicle, []), looseCount: 7 }
    const model = { ...template, placements: [a, b], placementById: new Map([['a', a], ['b', b]]),
      savedMetrics: { metrics: { restraint: saved } as never, absence: null } }
    const same = driveCargo(model, model.placements)
    expect(legFacts(same, driveStops(same), 0).restraint).toBe(saved)
    const edited = driveCargo(model, [a, { ...b, position: { x: 20, y: 50, z: 0 } }])
    expect(legFacts(edited, driveStops(edited), 0).restraint?.looseCount).not.toBe(7)
  })
  test('gửi được sang luồng phụ', async () => {
    const model = await seedScene()
    const cargo = driveCargo(model, model.placements)
    const copy = structuredClone(cargo)
    expect(legFacts(copy, driveStops(copy), 1)).toEqual(legFacts(cargo, driveStops(cargo), 1))
  })
})
