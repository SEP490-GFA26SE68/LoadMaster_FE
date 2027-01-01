import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { isRenderHeld } from '../scene/render-hold'

/**
 * Hai bộ canh khung 3D, đặt trong `SceneCanvas`: trang công khai (khung mở đầu `LandingStageViewer`, trang phương án mẫu
 * `SamplePlanViewer`) dùng cả hai, Planner (`LoadPlanViewer`) dùng `FirstFrame`. `FirstFrame` báo một lần khi khung hình đầu đã vẽ:
 * trang công khai lúc đó mới đổi ảnh tĩnh hay chữ chờ sang khung 3D, Planner lúc đó mới gỡ khung chờ và tải sẵn các gói còn lại.
 */
export function FirstFrame({ onFrame }: { onFrame: () => void }) {
  const done = useRef(false)
  useFrame((state) => {
    if (done.current || isRenderHeld(state)) return
    done.current = true
    onFrame()
  })
  return null
}

/** Mất ngữ cảnh WebGL giữa chừng (card đồ hoạ khởi động lại, hết bộ nhớ): báo trang đổi sang hình minh hoạ thay vì để khung đen. */
export function ContextWatch({ onLost }: { onLost: () => void }) {
  const canvas = useThree((state) => state.gl.domElement)
  useEffect(() => {
    canvas.addEventListener('webglcontextlost', onLost)
    return () => canvas.removeEventListener('webglcontextlost', onLost)
  }, [canvas, onLost])
  return null
}
