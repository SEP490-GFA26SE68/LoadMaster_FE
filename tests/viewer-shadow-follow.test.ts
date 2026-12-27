import { DirectionalLight, Group, Matrix4, Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import { createShadowFollow } from '@/features/viewer3d/scene/shadow-follow'

/** Đèn chính của cảnh cùng ma trận tra bóng three tính cho nó. */
function mainLight() {
  const light = new DirectionalLight()
  light.position.set(3, 12, 4)
  light.updateMatrixWorld()
  light.shadow.updateMatrices(light)
  return light
}
function posed(group: Group, pitch: number, roll: number, y: number) {
  group.rotation.set(roll, 0, pitch)
  group.position.y = y
  group.updateMatrixWorld()
}
const lookup = (matrix: Matrix4, body: Group, point: [number, number, number]) =>
  new Vector3(...point).applyMatrix4(body.matrixWorld).applyMatrix4(matrix)

const corners: [number, number, number][] = [[0, 0, 0], [6, 2.4, 0], [6, 0, 2.35], [-1.9, 1.2, 1.1]]

describe('bóng đi theo thân xe', () => {
  test('thân nghiêng thì điểm của thân vẫn tra đúng chỗ của nó trong bản đồ đã vẽ', () => {
    const light = mainLight()
    const body = new Group()
    posed(body, 0.004, 0, -0.02)
    const drawn = corners.map((corner) => lookup(light.shadow.matrix, body, corner))

    const follow = createShadowFollow()
    follow.capture([light], body)
    posed(body, 0.03, -0.04, -0.05)
    follow.apply(body)

    corners.forEach((corner, i) => {
      const now = lookup(light.shadow.matrix, body, corner)
      expect(now.distanceTo(drawn[i])).toBeLessThan(1e-9)
    })
  })

  test('nhiều khung liên tiếp không cộng dồn, thân về tư thế cũ thì ma trận về đúng như cũ', () => {
    const light = mainLight()
    const body = new Group()
    posed(body, 0, 0, 0)
    const original = light.shadow.matrix.clone()
    const follow = createShadowFollow()
    follow.capture([light], body)
    for (let i = 0; i < 500; i += 1) { posed(body, Math.sin(i) * 0.03, Math.cos(i) * 0.04, 0); follow.apply(body) }
    posed(body, 0, 0, 0)
    follow.apply(body)
    light.shadow.matrix.elements.forEach((value, i) => expect(value).toBeCloseTo(original.elements[i], 9))
  })

  test('chưa có lượt bóng nào thì chưa sẵn sàng và không đụng vào đèn', () => {
    const light = mainLight()
    const original = light.shadow.matrix.clone()
    const follow = createShadowFollow()
    const body = new Group()
    posed(body, 0.03, 0.02, 0)
    follow.apply(body)
    expect(follow.ready).toBe(false)
    expect(light.shadow.matrix.equals(original)).toBe(true)
    follow.capture([light], body)
    expect(follow.ready).toBe(true)
  })

  test('lượt bóng sau thay lượt trước: tư thế mới là mốc', () => {
    const light = mainLight()
    const body = new Group()
    posed(body, 0, 0, 0)
    const follow = createShadowFollow()
    follow.capture([light], body)
    posed(body, 0.03, 0, 0)
    light.shadow.updateMatrices(light)
    const fresh = light.shadow.matrix.clone()
    follow.capture([light], body)
    follow.apply(body)
    light.shadow.matrix.elements.forEach((value, i) => expect(value).toBeCloseTo(fresh.elements[i], 9))
  })
})
