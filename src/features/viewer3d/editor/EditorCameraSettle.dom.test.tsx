import { CameraControlsImpl } from '@react-three/drei'
import { render } from '@testing-library/react'
import * as THREE from 'three'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { OPENING_SMOOTH_TIME } from '../scene/opening-shot'
import { EditorCameraSettle } from './EditorCameraSettle'

/** Store R3F giả: chỉ `controls` và `invalidate`; máy quay là camera-controls thật, chạy bằng `update` như mỗi khung hình. */
const store = vi.hoisted(() => ({ controls: null as unknown, invalidate: vi.fn() }))
vi.mock('@react-three/fiber', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@react-three/fiber')>()),
  useThree: <T,>(selector: (state: typeof store) => T) => selector(store),
}))

const FAR = new THREE.Vector3(12, 8, 10)
const FRAMED = new THREE.Vector3(6, 4, 5)
let controls: CameraControlsImpl

beforeAll(() => { CameraControlsImpl.install({ THREE }) })
beforeEach(() => {
  controls = new CameraControlsImpl(new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 200))
  controls.smoothTime = 0.3
  store.controls = controls
  store.invalidate.mockClear()
})

/** Chạy `seconds` giây ở 60 khung hình mỗi giây. */
function run(seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) controls.update(1 / 60)
}

/** Camera cách góc nhìn đã canh bao xa, ở khung hình vừa vẽ. */
const offFrame = () => controls.camera.position.distanceTo(FRAMED)

function glide() {
  void controls.setLookAt(FAR.x, FAR.y, FAR.z, 0, 0, 0, false)
  void controls.setLookAt(FRAMED.x, FRAMED.y, FRAMED.z, 0, 0, 0, true)
  run(0.1)
}

test('vào Chỉnh sửa lúc camera còn lướt: camera tới đích ngay và đứng yên từ khung hình kế', () => {
  glide()
  expect(offFrame()).toBeGreaterThan(1)

  render(<EditorCameraSettle />)

  expect(store.invalidate).toHaveBeenCalled()
  controls.update(1 / 60)
  expect(offFrame()).toBeCloseTo(0, 6)
  run(0.5)
  expect(offFrame()).toBeCloseTo(0, 6)
})

test('cắt lượt vào khung đầu tiên thì lần đổi góc nhìn sau lướt ở nhịp thường', () => {
  controls.smoothTime = OPENING_SMOOTH_TIME
  glide()

  render(<EditorCameraSettle />)

  expect(controls.smoothTime).toBe(0.3)
})

test('camera đang đứng yên thì vào Chỉnh sửa giữ nguyên góc người dùng đã xoay', () => {
  void controls.setLookAt(3, 2, 7, 0.5, 0, 0.2, false)
  controls.update(1 / 60)
  const before = controls.camera.position.clone()
  controls.smoothTime = 0.05

  render(<EditorCameraSettle />)
  run(0.5)

  expect(controls.camera.position.distanceTo(before)).toBeCloseTo(0, 9)
  // Giảm chuyển động đặt nhịp riêng, ngắn hơn: giữ nguyên
  expect(controls.smoothTime).toBe(0.05)
})
