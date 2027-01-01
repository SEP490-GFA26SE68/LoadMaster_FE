import { useCallback, useEffect, useRef, useState } from 'react'
import type { StopCompletion } from './operations/stop-complete'
import { STOP_PULSE_MS, type SceneCue } from './scene-cue'

type CueEvent = { kind: 'stop-loaded'; stopNumber: number } | { kind: 'truck-loaded' } | { kind: 'approved' }

type Options = {
  /** Bước mà lượt phát vừa đưa tới và thời gian kiện của bước bay vào; `null` khi người xem tự đổi bước. */
  entry: { readonly step: number; readonly ms: number } | null
  completions: readonly StopCompletion[]
  totalSteps: number
  /** Phiên này mở ngay sau khi duyệt. */
  justApproved: boolean
}

/**
 * Khi nào khung 3D có một hoạt ảnh nhỏ. Lượt phát lại vừa đưa kiện cuối của một điểm giao vào chỗ thì điểm đó sáng một nhịp, xong cả xe
 * thì máy quay lùi ra; duyệt xong thì cửa đóng rồi mở. Người xem tự kéo bước thì không có hoạt ảnh nào: dấu tích trên thanh đã nói đủ.
 */
export function useSceneCue({ entry, completions, totalSteps, justApproved }: Options) {
  const [cue, setCue] = useState<SceneCue | null>(justApproved ? { kind: 'approved', seq: 1 } : null)
  const announce = useCallback((event: CueEvent) => setCue((current) => ({ ...event, seq: (current?.seq ?? 0) + 1 })), [])
  const handled = useRef<Options['entry']>(null)
  const timers = useRef<number[]>([])

  useEffect(() => {
    if (handled.current === entry) return
    handled.current = entry
    if (!entry) {
      timers.current.forEach((timer) => window.clearTimeout(timer))
      timers.current = []
      return
    }
    // Bước sau không huỷ hẹn giờ của bước trước: kiện bay vào gần hết khoảng chờ, nhịp sáng bắt đầu khi kiện đã nằm yên
    const later = (ms: number, event: CueEvent) => { timers.current.push(window.setTimeout(() => announce(event), ms)) }
    const completed = completions.find(({ step }) => step === entry.step)
    if (completed) later(entry.ms, { kind: 'stop-loaded', stopNumber: completed.stopNumber })
    if (entry.step >= totalSteps) later(entry.ms + STOP_PULSE_MS, { kind: 'truck-loaded' })
  }, [announce, completions, entry, totalSteps])

  useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), [])

  return { cue, announce }
}
