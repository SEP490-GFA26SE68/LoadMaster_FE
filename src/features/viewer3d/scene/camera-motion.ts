import { Vector3 } from 'three'
import type { ComponentRef } from 'react'
import type { CameraControls } from '@react-three/drei'

/** camera-controls của khung 3D, như `CameraRig` để vào store của R3F (`makeDefault`). */
export type SceneControls = ComponentRef<typeof CameraControls>

/** smoothTime của SmoothDamp ≈ 60% thời gian tới đích → ~500ms */
export const SMOOTH_TIME = 0.3
export const REDUCED_SMOOTH_TIME = 0.05

// `controls.enabled = false` chỉ chặn tay người dùng: quãng lướt đang chạy vẫn chạy tới hết. Hai hàm dưới dừng chính quãng lướt đó.
// camera-controls không phát sự kiện nào cho chúng, nên nơi gọi tự `invalidate()`.

/** Tới đích ngay: camera đứng ở chỗ nó đang lướt tới. Đang đứng yên thì không đổi gì. */
export function finishCameraMove(controls: SceneControls) {
  controls.stop()
  // Lượt vào khung đầu tiên lướt chậm hơn, và chỉ trả nhịp thường lại khi tự chạy xong
  controls.smoothTime = Math.min(controls.smoothTime, SMOOTH_TIME)
}

/** Đứng lại ngay chỗ người xem đang thấy, bỏ phần còn lại của quãng lướt. */
export function holdCamera(controls: SceneControls) {
  const eye = controls.getPosition(new Vector3(), false)
  const target = controls.getTarget(new Vector3(), false)
  void controls.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, false)
}
