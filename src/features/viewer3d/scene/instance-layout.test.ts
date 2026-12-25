import { InstancedMesh, MeshBasicMaterial, BoxGeometry, Raycaster, Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import { benchmarkScene, sceneBox } from '@/test/scene'
import type { ScenePlacement } from '../scene-input'
import { deriveSceneSemantics } from '../operations/scene-semantics'
import { unloadSequence } from '../operations/unloading'
import { cargoBounds, writeCargoMatrix } from './cargo-buffers'
import { createInstanceLayout, shownCount } from './instance-layout'
import { boxCorners } from './units'

const scene = benchmarkScene(1000)
const { placements } = scene
const WIDTH = scene.vehicle.innerWidthCm

describe('thứ tự chỗ của kiện trong lưới', () => {
  test('theo bước xếp trước, cùng bước thì theo mã', () => {
    const items = [sceneBox('B', 0, 0, 0, { step: 3 }), sceneBox('C', 10, 0, 0, { step: 1 }), sceneBox('A', 20, 0, 0, { step: 3 }),
      sceneBox('D', 30, 0, 0, { step: 2 })]
    expect(createInstanceLayout(items).instanceToPlacementId).toStrictEqual(['C', 'D', 'A', 'B'])
    expect(createInstanceLayout([...items].reverse()).instanceToPlacementId).toStrictEqual(['C', 'D', 'A', 'B'])
  })
})

describe('số chỗ phải vẽ', () => {
  test('là chỗ cuối cùng còn hiện cộng một; không kiện nào hiện thì bằng 0', () => {
    expect(shownCount([true, false, true, false, false], Boolean)).toBe(3)
    expect(shownCount([false, false], Boolean)).toBe(0)
    expect(shownCount([], Boolean)).toBe(0)
  })

  test('lượt xếp ở bước n vẽ đúng n kiện đặc, và chỉ tới kiện kế tiếp cho lưới mờ', () => {
    const { instanceToPlacementId } = createInstanceLayout(placements)
    for (const step of [1, 250, 999, 1000]) {
      const { appearanceById } = deriveSceneSemantics(placements, { kind: 'loading', step })
      const shown = (visibility: string) => shownCount(instanceToPlacementId, (id) => appearanceById.get(id)?.visibility === visibility)
      expect(shown('opaque')).toBe(step)
      expect(shown('dim')).toBe(step < 1000 ? step + 1 : 0)
    }
  })

  test('lượt dỡ không bao giờ bỏ sót kiện còn trên xe', () => {
    const { instanceToPlacementId, placementIdToInstance } = createInstanceLayout(placements)
    const order = unloadSequence(placements).ordered.map((p) => p.id)
    for (const done of [0, 1, 333, 640, 999, 1000]) {
      const unloadedIds = new Set(order.slice(0, done))
      const { appearanceById } = deriveSceneSemantics(placements, { kind: 'unloading', step: done, unloadedIds, currentId: order[done] })
      const count = shownCount(instanceToPlacementId, (id) => appearanceById.get(id)?.visibility === 'opaque')
      const onTruck = order.slice(done)
      expect(onTruck.every((id) => placementIdToInstance.get(id)! < count)).toBe(true)
      expect(count).toBe(onTruck.length ? Math.max(...onTruck.map((id) => placementIdToInstance.get(id)!)) + 1 : 0)
    }
  })
})

/** Kiện đầu tiên một tia song song trục X, từ ngoài cửa sau vào, chạm phải: tính từ số đo của kiện, không qua lưới. */
function firstFromRear(shown: readonly ScenePlacement[], y: number, z: number): string | undefined {
  return shown.filter((p) => { const [min, max] = boxCorners(p, WIDTH); return min[1] < y && y < max[1] && min[2] < z && z < max[2] })
    .sort((a, b) => b.position.x + b.lengthCm - (a.position.x + a.lengthCm))[0]?.id
}

test('bấm vào một kiện giữa lượt dỡ trả đúng kiện nhìn thấy, dù lưới đã cắt bớt chỗ', () => {
  const layout = createInstanceLayout(placements)
  const order = unloadSequence(placements).ordered
  const unloadedIds = new Set(order.slice(0, 640).map((p) => p.id))
  const shown = placements.filter((p) => !unloadedIds.has(p.id))
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), placements.length)
  layout.instanceToPlacementId.forEach((id, index) => writeCargoMatrix(mesh, index, layout.placementById.get(id)!, WIDTH, !unloadedIds.has(id)))
  mesh.count = shownCount(layout.instanceToPlacementId, (id) => !unloadedIds.has(id))
  mesh.boundingSphere = cargoBounds(placements, WIDTH)
  mesh.updateMatrixWorld()

  const raycaster = new Raycaster()
  for (const target of shown.filter((_, index) => index % 7 === 0)) {
    const [min, max] = boxCorners(target, WIDTH)
    const y = (min[1] + max[1]) / 2, z = (min[2] + max[2]) / 2
    raycaster.set(new Vector3(100, y, z), new Vector3(-1, 0, 0))
    const hit = raycaster.intersectObject(mesh)[0]!
    expect(layout.instanceToPlacementId[hit.instanceId!]).toBe(firstFromRear(shown, y, z))
  }
})
