import { BoxGeometry, Color, InstancedMesh, MeshBasicMaterial } from 'three'
import { expect, test } from 'vitest'
import { sceneBox } from '@/test/scene'
import { drawInstances, writeCargoMatrix } from './cargo-buffers'

const CAPACITY = 4

function lattice(): InstancedMesh {
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), CAPACITY)
  for (let index = 0; index < CAPACITY; index++) mesh.setColorAt(index, new Color(1, 1, 1))
  return mesh
}

test('lưới chỉ vẽ tới chỗ cuối còn hiện; không còn chỗ nào thì ra khỏi lượt vẽ, có lại thì vẽ tiếp', () => {
  const mesh = lattice()
  drawInstances(mesh, 3)
  expect([mesh.count, mesh.visible]).toStrictEqual([3, true])
  drawInstances(mesh, 0)
  expect([mesh.count, mesh.visible]).toStrictEqual([0, false])
  drawInstances(mesh, 1)
  expect([mesh.count, mesh.visible]).toStrictEqual([1, true])
})

test('lưới đang ẩn nhận bao nhiêu lần đổi cũng chỉ nợ một lần tải cả dãy, và lần vẽ lại không sót chỗ nào', () => {
  const mesh = lattice()
  for (let round = 0; round < 50; round++) {
    writeCargoMatrix(mesh, round % CAPACITY, sceneBox('A', round, 0, 0), 200, true)
    drawInstances(mesh, 0)
  }
  expect(mesh.instanceMatrix.updateRanges).toStrictEqual([{ start: 0, count: CAPACITY * 16 }])
  expect(mesh.instanceColor!.updateRanges).toStrictEqual([{ start: 0, count: CAPACITY * 3 }])

  writeCargoMatrix(mesh, 2, sceneBox('A', 0, 0, 0), 200, true)
  drawInstances(mesh, 3)
  expect(mesh.instanceMatrix.updateRanges).toContainEqual({ start: 0, count: CAPACITY * 16 })
})
