import { render } from '@testing-library/react'
import { BoxGeometry, DirectionalLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, type WebGLRenderer } from 'three'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

// `get` của R3F giữ nguyên danh tính giữa các lần vẽ
const r3f = vi.hoisted(() => {
  const box = { state: {} as Record<string, unknown>, get: () => box.state }
  return box
})
vi.mock('@react-three/fiber', () => ({
  useThree: <T,>(selector: (state: { get: typeof r3f.get }) => T) => selector({ get: r3f.get }),
}))

const { ShadowOnDemand } = await import('./ShadowOnDemand')

let passes: number
let blanks: number
let pushedAt: number
let fresh: boolean
let scene: Scene
let light: DirectionalLight
let box: Mesh
let gl: WebGLRenderer
const invalidate = vi.fn()
const camera = new PerspectiveCamera()

/** `WebGLObjects.update` của three: dữ liệu instance của một vật lên card một lần cho mỗi số khung, gặp lại đúng số đó thì bỏ qua. */
function push() {
  const { frame } = gl.info.render
  if (pushedAt !== frame) fresh = true
  pushedAt = frame
}

/**
 * Một lần `gl.render` của three, thu gọn còn phần đụng tới bóng, đúng thứ tự của nó: cập nhật ma trận, gọi `onBeforeRender`, dựng danh
 * sách vẽ (đẩy dữ liệu), tăng số khung, rồi lượt bóng (đẩy lần nữa). `fresh`: khung vừa vẽ có dữ liệu instance mới nhất.
 */
function draw() {
  fresh = false
  scene.updateMatrixWorld()
  scene.onBeforeRender(gl, scene, camera, null as never, null as never, null as never)
  push()
  gl.info.render.frame += 1
  gl.shadowMap.render([light], scene, camera)
  return { passes, blanks }
}

beforeEach(() => {
  vi.useFakeTimers()
  passes = 0
  blanks = 0
  pushedAt = -1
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
    // Lượt bóng của một cảnh không vật nào chỉ xoá bản đồ, không đẩy dữ liệu của ai
    render: (_lights: unknown, drawn: Scene) => {
      if (!shadowMap.autoUpdate && !shadowMap.needsUpdate) return
      shadowMap.needsUpdate = false
      if (drawn.children.length === 0) {
        blanks += 1
        return
      }
      passes += 1
      push()
    },
  }
  gl = { shadowMap, info: { render: { calls: 0, triangles: 0, frame: 0 } } } as unknown as WebGLRenderer
  r3f.state = { gl, scene, invalidate }
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** Hai khung mở cảnh: khung đọc bản đồ trống rồi khung vẽ bóng đầu tiên. */
function open() {
  draw()
  draw()
  invalidate.mockReset()
}

/** Kiện chạy liên tục `ms` mili giây trên màn 100 Hz: khung nào cũng đổi chỗ. */
function slide(ms: number) {
  for (let t = 0; t < ms; t += 10) {
    vi.advanceTimersByTime(10)
    box.position.x += 0.01
    draw()
  }
}

test('the first drawn frame reads a blank shadow map, no caster drawn; the very next one, asked for right away, draws the shadow', () => {
  render(<ShadowOnDemand />)
  // Không có bản đồ nào thì sampler bóng nhận một texture không so chiều sâu và trình duyệt bỏ mọi lệnh vẽ của khung đầu
  expect(draw()).toEqual({ passes: 0, blanks: 1 })
  expect(invalidate).toHaveBeenCalledOnce()
  expect(draw()).toEqual({ passes: 1, blanks: 1 })
  expect(draw()).toEqual({ passes: 1, blanks: 1 })
  expect(invalidate).toHaveBeenCalledOnce()
})

test('unmounting hands the renderer back to three, even before the first shadow pass', () => {
  const view = render(<ShadowOnDemand />)
  draw()
  view.unmount()
  expect(gl.shadowMap.autoUpdate).toBe(true)
  expect(draw().passes).toBe(1)
})

test('cargo that moves on every frame redraws the shadow map at most 12 times a second', () => {
  render(<ShadowOnDemand />)
  open()
  slide(1000)
  expect(passes - 1).toBeGreaterThan(8)
  expect(passes - 1).toBeLessThanOrEqual(12)
})

test('when the cargo stops, one closing frame is asked for and draws the shadow of the final place', () => {
  render(<ShadowOnDemand />)
  open()
  slide(50)
  expect(passes, 'still inside the gap after the first shadow').toBe(1)
  expect(vi.getTimerCount(), 'one timer, however many frames changed').toBe(1)
  vi.advanceTimersByTime(200)
  expect(invalidate).toHaveBeenCalledOnce()
  expect(draw().passes).toBe(2)
  expect(draw().passes).toBe(2)
  expect(vi.getTimerCount(), 'nothing left to pay: the demand loop can rest').toBe(0)
})

test('a frame drawn for another reason once the gap is over pays the debt and cancels the timer', () => {
  render(<ShadowOnDemand />)
  open()
  slide(50)
  // Luồng chính bận nên hẹn giờ chưa kịp chạy, nhưng một khung khác (xoay camera) đã tới
  const late = performance.now() + 500
  vi.spyOn(performance, 'now').mockReturnValue(late)
  expect(draw().passes).toBe(2)
  expect(vi.getTimerCount()).toBe(0)
})

test('the frame after a shadow pass still sends the new cargo to the card, and frames are still counted one by one', () => {
  render(<ShadowOnDemand />)
  open()
  expect(passes).toBe(1)
  box.position.x += 1
  draw()
  expect(passes, 'inside the gap: this frame has no shadow pass to send the data a second time').toBe(1)
  expect(fresh).toBe(true)
  expect(gl.info.render.frame).toBe(3)
})

test('locked keeps the current shadow map without waking the loop; unlocking pays what is owed', () => {
  const view = render(<ShadowOnDemand />)
  open()
  slide(50)
  view.rerender(<ShadowOnDemand locked />)
  expect(vi.getTimerCount()).toBe(0)
  slide(500)
  expect(passes).toBe(1)
  expect(invalidate).not.toHaveBeenCalled()
  view.rerender(<ShadowOnDemand />)
  expect(invalidate).toHaveBeenCalledOnce()
  expect(draw().passes).toBe(2)
})

test('unlocking with nothing owed asks for no frame', () => {
  const view = render(<ShadowOnDemand locked />)
  open()
  expect(passes, 'the first shadow map is drawn even while locked').toBe(1)
  view.rerender(<ShadowOnDemand />)
  expect(invalidate).not.toHaveBeenCalled()
})

test('unmounting with a debt cancels the timer', () => {
  const view = render(<ShadowOnDemand />)
  open()
  slide(50)
  view.unmount()
  expect(vi.getTimerCount()).toBe(0)
  vi.advanceTimersByTime(500)
  expect(invalidate).not.toHaveBeenCalled()
})
