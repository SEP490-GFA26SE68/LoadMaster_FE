import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import { Vector3, type Group } from 'three'
import type { Vec3 } from '../scene/units'
import { returnSlideLeft } from './drop-rejected'

/**
 * Đưa proxy của kiện thả sai chỗ trượt về chỗ cũ, theo nhịp khung hình của khung 3D (không state React, không hẹn giờ riêng). Giờ tính
 * từ khung hình đầu tiên của cú trượt: demand loop vừa nghỉ thì khung đầu có thể tới muộn, kiện vẫn trượt trọn quãng.
 */
export function useReturnSlide(object: RefObject<Group | null>, reducedMotion: boolean) {
  const invalidate = useThree((s) => s.invalidate)
  const run = useRef<{ readonly home: Vector3; readonly offset: Vector3; startedAt: number | null } | null>(null)

  useFrame(() => {
    const slide = run.current
    if (!slide || !object.current) return
    const now = performance.now()
    slide.startedAt ??= now
    const left = returnSlideLeft(now - slide.startedAt)
    object.current.position.copy(slide.home).addScaledVector(slide.offset, left)
    if (left > 0) invalidate()
    else run.current = null
  }, -2)

  return useMemo(() => ({
    /** Đặt thẳng về `home`. Đang trượt về đúng chỗ đó thì để trượt nốt: màn vẽ lại giữa chừng không làm kiện nhảy. */
    settle(home: Vec3) {
      if (run.current?.home.equals(new Vector3(...home))) return
      run.current = null
      object.current?.position.set(...home)
    },
    /** Trượt từ chỗ đang đứng về `home`; giảm chuyển động thì đặt thẳng. */
    slideTo(home: Vec3) {
      const target = new Vector3(...home)
      run.current = null
      if (!object.current) return
      if (reducedMotion) object.current.position.copy(target)
      else run.current = { home: target, offset: object.current.position.clone().sub(target), startedAt: null }
      invalidate()
    },
    /** Kết thúc ngay cú trượt đang dở, kiện đứng ở chỗ cũ (người dùng nắm lại kiện). */
    stop() {
      if (run.current) object.current?.position.copy(run.current.home)
      run.current = null
    },
  }), [invalidate, object, reducedMotion])
}
