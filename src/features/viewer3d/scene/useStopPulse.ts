import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector2 } from 'three'
import { stopGlow, STOP_PULSE_MS, type SceneCue } from '../scene-cue'

/** Biến shader của nhịp sáng: x là số điểm giao đang sáng, y là độ sáng (0 là không kiện nào sáng). */
export type StopPulse = { readonly value: Vector2 }

/** Khung hình thưa (tab vừa hiện lại, máy chậm) không làm nhịp nhảy quá chừng này. */
const MAX_FRAME_MS = 100

function write(pulse: StopPulse, stopNumber: number, strength: number) {
  pulse.value.set(stopNumber, strength)
}

/**
 * Mọi kiện của điểm giao vừa xếp xong sáng lên một nhịp bằng chính màu của chúng: chỉ một biến shader đổi, không ghi lại màu, ma trận hay
 * React. `enabled` tắt ở bậc hình không có shader này và khi người xem chọn giảm chuyển động.
 */
export function useStopPulse(cue: SceneCue | null, enabled: boolean): StopPulse {
  const [pulse] = useState<StopPulse>(() => ({ value: new Vector2(0, 0) }))
  const invalidate = useThree((state) => state.invalidate)
  // Khung 3D tạm không nhận hoạt ảnh nào (chỉnh sửa, chạy giả định) thì `cue` là null rồi trở lại đúng cái cũ: không chạy lại
  const seen = useRef<SceneCue | null>(null)
  const running = useRef<{ stopNumber: number; ms: number; started: boolean } | null>(null)

  useEffect(() => {
    if (!cue || cue === seen.current) return
    seen.current = cue
    if (!enabled || cue.kind !== 'stop-loaded') return
    running.current = { stopNumber: cue.stopNumber, ms: 0, started: false }
    invalidate()
  }, [cue, enabled, invalidate])

  useFrame((_, delta) => {
    const run = running.current
    if (!run) return
    // Khung đầu sau lúc cảnh nghỉ mang cả quãng nghỉ trong `delta`
    if (run.started) run.ms += Math.min(delta * 1000, MAX_FRAME_MS)
    run.started = true
    write(pulse, run.stopNumber, stopGlow(run.ms))
    if (run.ms >= STOP_PULSE_MS) running.current = null
    else invalidate()
  })

  return pulse
}
