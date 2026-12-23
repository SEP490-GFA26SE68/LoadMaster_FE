import { addAfterEffect, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { QualityTier } from '../usePerformanceFlags'
import { isSceneIdle } from './perf-idle'
import { isRenderHeld } from './render-hold'
import { shadowPassOf } from './ShadowOnDemand'

export type PerfSample = {
  /** Chỉ đo chuỗi frame liên tục; null khi scene nghỉ hoặc chưa đủ mẫu. */
  fps: number | null
  /** Khoảng cách giữa các frame, không phải GPU timer query. */
  frameTimeMs: number | null
  /**
   * Chi phí của khung vừa vẽ **kể cả lượt bóng**: tier có bóng chỉ vẽ lại shadow map khi vật đổ bóng đổi (`ShadowOnDemand`), khung dùng
   * lại bản đồ bóng cũ vẫn cộng chi phí của lượt bóng gần nhất — số không nhảy theo khung và vẫn là khung đắt nhất cho trần draw call.
   */
  drawCalls: number
  triangles: number
  /** Số lần shadow map đã vẽ lại từ khi bật bóng; 0 khi tier không có bóng. */
  shadowPasses: number
  placementCount: number
  dpr: number
  qualityTier: QualityTier
  renderedFrames: number
  idle: boolean
  /** Mẫu có khung hình trong quãng ổn định sau khi cảnh đổi (`SETTLE_MS`): chính sách chất lượng bỏ qua, overlay vẫn hiện số. */
  settling: boolean
}

const SAMPLE_INTERVAL_MS = 500
/**
 * Quãng bỏ qua sau khi cảnh đổi (mở khung, đổi phương án hay xe, đổi tier): vài khung đầu dựng lại hình học và biên dịch shader nên chậm
 * hẳn — không được tính là "mẫu chậm" để hạ tier. Luật "3 mẫu chậm" giữ nguyên, chỉ không đếm trong quãng này.
 */
export const SETTLE_MS = 2000

type Counters = {
  renderedFrames: number
  lastFrameAt: number
  requestedNextFrame: boolean
  activeIntervals: number
  activeElapsedMs: number
  drawCalls: number
  triangles: number
  shadowPasses: number
  /** Có khung hình trong quãng ổn định kể từ lần gửi mẫu trước. */
  settling: boolean
  /** DPR của khung trước: khung đầu sau khi đổi DPR (khung nét lúc nghỉ, về DPR của tier) dựng lại bộ đệm, không tính vào FPS. */
  lastDpr: number
  /** Tab vừa ẩn hoặc vừa hiện lại: khoảng tới khung trước là thời gian tab ẩn, không phải thời gian vẽ. */
  resumed: boolean
}

const tabHidden = () => document.visibilityState === 'hidden'

/**
 * Debug thuần quan sát: không invalidate và không thêm frame vào demand loop.
 * useFrame chạy trước renderer; addAfterEffect mới đọc được số draw call đúng.
 * Cờ capture bảo đảm frame từ Canvas khác không bị tính vào viewer này.
 */
export function PerfProbe({
  onSample,
  placementCount,
  qualityTier,
  scene,
  onRest,
}: {
  onSample: (sample: PerfSample) => void
  /** Gọi ở mỗi nhịp lấy mẫu khi cảnh vẫn nghỉ mà không có gì mới để công bố: chính sách chất lượng đếm được quãng nghỉ dài. */
  onRest?: () => void
  placementCount: number
  qualityTier: QualityTier
  /** Cảnh đang vẽ (model của phương án): đổi tham chiếu là bắt đầu lại quãng ổn định. */
  scene?: object
}) {
  const get = useThree((state) => state.get)
  const pendingCapture = useRef(false)
  const frameStartedAt = useRef(0)
  const counters = useRef<Counters>({
    renderedFrames: 0,
    lastFrameAt: 0,
    requestedNextFrame: false,
    activeIntervals: 0,
    activeElapsedMs: 0,
    drawCalls: 0,
    triangles: 0,
    shadowPasses: 0,
    settling: true,
    lastDpr: 0,
    resumed: false,
  })
  const settleUntil = useRef(0)
  useEffect(() => {
    settleUntil.current = performance.now() + SETTLE_MS
    counters.current.settling = true
  }, [scene, qualityTier])

  // Tab ẩn thì trình duyệt ngưng (hoặc thưa) khung hình: bỏ mẫu đang tích, không đếm khoảng hở, hiện lại thì bắt đầu quãng ổn định
  useEffect(() => {
    const handleVisibility = () => {
      const current = counters.current
      current.activeIntervals = 0
      current.activeElapsedMs = 0
      current.resumed = true
      if (tabHidden()) return
      settleUntil.current = performance.now() + SETTLE_MS
      current.settling = true
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  useFrame(() => {
    if (isRenderHeld(get())) return
    frameStartedAt.current = performance.now()
    pendingCapture.current = true
    // Quãng ổn định đếm từ khung vẽ đầu tiên, không từ lúc gắn: trước đó `ShaderWarmup` có thể đã chờ hơn một giây
    if (counters.current.renderedFrames === 0) settleUntil.current = frameStartedAt.current + SETTLE_MS
  })

  useEffect(() => {
    const unsubscribe = addAfterEffect(() => {
      if (!pendingCapture.current) return
      pendingCapture.current = false
      const state = get()
      const current = counters.current
      const timestamp = frameStartedAt.current
      const interval = timestamp - current.lastFrameAt
      const dpr = state.viewport.dpr
      const hidden = tabHidden()
      // Không tính quãng scene nghỉ giữa hai click là frame chậm, cũng không tính khung vừa đổi DPR (dựng lại bộ đệm) hay quãng tab ẩn.
      if (current.requestedNextFrame && interval > 0 && dpr === current.lastDpr && !hidden && !current.resumed) {
        current.activeIntervals += 1
        current.activeElapsedMs += interval
      }
      if (timestamp < settleUntil.current) current.settling = true
      current.lastDpr = dpr
      current.resumed = hidden
      current.renderedFrames += 1
      current.lastFrameAt = timestamp
      current.requestedNextFrame = state.frameloop === 'always' || state.internal.frames > 0
      const { calls, triangles, frame } = state.gl.info.render
      const shadow = shadowPassOf(state.gl)
      const reused = shadow && shadow.frame !== frame ? shadow : null
      current.drawCalls = calls + (reused?.calls ?? 0)
      current.triangles = triangles + (reused?.triangles ?? 0)
      current.shadowPasses = shadow?.passes ?? 0
    })

    let publishedFrames = -1
    let publishedIdle = false
    const timer = window.setInterval(() => {
      const current = counters.current
      if (current.renderedFrames === 0 || tabHidden()) return
      // `requestedNextFrame` chốt lúc frame cuối ghi xong; frame được xin sau đó (react-spring, con trỏ, effect) chỉ thấy ở đây
      const state = get()
      const pendingFrames = state.frameloop === 'always' ? 1 : state.internal.frames
      const now = performance.now()
      const idle = isSceneIdle(current.requestedNextFrame, now - current.lastFrameAt, pendingFrames)
      const settling = current.settling || now < settleUntil.current
      if (publishedFrames === current.renderedFrames && publishedIdle === idle) {
        if (idle) onRest?.()
        return
      }
      const frameTimeMs = !idle && current.activeIntervals > 0
        ? current.activeElapsedMs / current.activeIntervals
        : null

      onSample({
        fps: frameTimeMs === null ? null : Math.round(1000 / frameTimeMs),
        frameTimeMs,
        drawCalls: current.drawCalls,
        triangles: current.triangles,
        shadowPasses: current.shadowPasses,
        placementCount,
        dpr: state.gl.getPixelRatio(),
        qualityTier,
        renderedFrames: current.renderedFrames,
        idle,
        settling,
      })
      publishedFrames = current.renderedFrames
      publishedIdle = idle
      current.activeIntervals = 0
      current.activeElapsedMs = 0
      current.settling = false
    }, SAMPLE_INTERVAL_MS)

    return () => {
      window.clearInterval(timer)
      unsubscribe()
    }
  }, [get, onSample, onRest, placementCount, qualityTier])

  return null
}
