import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { finishCameraMove, type SceneControls } from '../scene/camera-motion'

/**
 * Vào Chỉnh sửa là camera đứng yên: quãng lướt đang chạy — canh khung lúc mở màn, đổi góc nhìn, thôi lấy nét — tới đích ngay. Không thì
 * kiện và ba mũi tên X / Y / Z trôi trên màn hình trong lúc người dùng nhắm: bấm trượt, hoặc kiện dời sai quãng tay kéo.
 */
export function EditorCameraSettle() {
  const controls = useThree((state) => state.controls) as SceneControls | null
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    if (!controls) return
    finishCameraMove(controls)
    invalidate()
  }, [controls, invalidate])
  return null
}
