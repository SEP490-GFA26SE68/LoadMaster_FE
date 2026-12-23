import { render } from '@testing-library/react'
import { BoxGeometry, DirectionalLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, type WebGLRenderer } from 'three'
import { beforeEach, expect, test, vi } from 'vitest'

const r3f = vi.hoisted(() => ({ state: {} as Record<string, unknown> }))
vi.mock('@react-three/fiber', () => ({
  useThree: <T,>(selector: (state: { get: () => typeof r3f.state }) => T) => selector({ get: () => r3f.state }),
}))

const { ShadowOnDemand } = await import('./ShadowOnDemand')

let passes: number
let scene: Scene
let light: DirectionalLight
let box: Mesh
let gl: WebGLRenderer
const invalidate = vi.fn()
const camera = new PerspectiveCamera()

/** Một lần `gl.render` của three, thu gọn còn phần đụng tới bóng: cập nhật ma trận, gọi `onBeforeRender`, rồi lượt bóng. */
function draw() {
  scene.updateMatrixWorld()
  scene.onBeforeRender(gl, scene, camera, null as never, null as never, null as never)
  const intensity = light.shadow.intensity
  gl.shadowMap.render([light], scene, camera)
  return { passes, intensity }
}

beforeEach(() => {
  passes = 0
  invalidate.mockReset()
  scene = new Scene()
  light = new DirectionalLight()
  light.castShadow = true
  box = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
  box.castShadow = true
  scene.add(light, box)
  const shadowMap = {
    enabled: true,
    autoUpdate: true,
    needsUpdate: false,
    render: () => {
      if (!shadowMap.autoUpdate && !shadowMap.needsUpdate) return
      passes += 1
      shadowMap.needsUpdate = false
    },
  }
  gl = { shadowMap, info: { render: { calls: 0, triangles: 0, frame: 0 } } } as unknown as WebGLRenderer
  r3f.state = { gl, scene, invalidate }
})

test('the first drawn frame has no shadow pass; the very next one, asked for right away, draws it', () => {
  render(<ShadowOnDemand />)
  // Chưa có bản đồ bóng nào: cường độ 0 để khung đầu không lấy nhầm bản đồ rỗng làm vùng tối
  expect(draw()).toEqual({ passes: 0, intensity: 0 })
  expect(invalidate).toHaveBeenCalledOnce()
  expect(draw()).toEqual({ passes: 1, intensity: 1 })
  expect(draw()).toEqual({ passes: 1, intensity: 1 })
  expect(invalidate).toHaveBeenCalledOnce()
})

test('unmounting hands the renderer back to three, even before the first shadow pass', () => {
  const view = render(<ShadowOnDemand />)
  draw()
  view.unmount()
  expect(light.shadow.intensity).toBe(1)
  expect(gl.shadowMap.autoUpdate).toBe(true)
  expect(draw().passes).toBe(1)
})
