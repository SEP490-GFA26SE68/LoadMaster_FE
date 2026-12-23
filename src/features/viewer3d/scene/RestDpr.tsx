import { addAfterEffect, useFrame, useStore } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { IDLE_AFTER_MS } from './perf-idle'
import { isRenderHeld } from './render-hold'
import { nextDprPhase, targetDprOf, type DprPhase, type DprRange } from './rest-dpr'

/**
 * Đổi DPR theo trạng thái cảnh (`rest-dpr.ts`): chuyển động vẽ ở DPR của tier, demand loop dừng đủ `IDLE_AFTER_MS` thì vẽ lại một
 * khung nét. Không xin frame nào ngoài lần `setDpr` (R3F tự vẽ đúng một khung khi store đổi), giữ `frameloop="demand"`.
 *
 * Cả hai mức đều bị hạ cho vừa trần điểm ảnh `maxPixels` của tier, theo cỡ khung đang có: áp ngay lúc gắn (trước khung đầu) và mỗi
 * lần khung đổi cỡ. Canvas gọi `configure({ dpr })` mỗi lần nơi gọi vẽ lại và đặt DPR về khoảng của tier; store đổi thì đặt lại đúng
 * mức ngay trong cùng lượt (khung kế vẽ ở mức đó, không xin thêm khung). Kích thước CSS không đổi nên picking, nhãn DOM neo theo kiện
 * và nhãn neo (đều tính theo `size` CSS px) giữ đúng chỗ.
 */
export function RestDpr({ range, maxPixels }: { range: DprRange; maxPixels: number }) {
  const store = useStore()
  const [min, max] = range
  const phase = useRef<DprPhase>('moving')
  const pendingCapture = useRef(false)

  useFrame((state) => { pendingCapture.current = !isRenderHeld(state) })

  useEffect(() => {
    // Đổi tier: Canvas đặt DPR của tier mới; bắt đầu lại từ "đang chạy" để khung nét chỉ vẽ khi cảnh dừng hẳn
    phase.current = 'moving'
    let timer = 0
    const get = store.getState
    const target = () => {
      const { width, height } = get().size
      return targetDprOf(phase.current, [min, max], window.devicePixelRatio || 1, { width, height, maxPixels })
    }
    const apply = () => {
      const want = target()
      if (get().viewport.dpr !== want) get().setDpr(want)
    }
    const handleIdle = () => {
      timer = 0
      const state = get()
      if (state.internal.frames > 0) return
      phase.current = nextDprPhase(phase.current, { kind: 'idle' })
      apply()
    }
    const unsubscribeFrames = addAfterEffect(() => {
      if (!pendingCapture.current) return
      pendingCapture.current = false
      const requestsNext = get().internal.frames > 0
      const before = phase.current
      phase.current = nextDprPhase(before, { kind: 'frame', requestsNext })
      if (phase.current !== before) apply()
      window.clearTimeout(timer)
      timer = requestsNext ? 0 : window.setTimeout(handleIdle, IDLE_AFTER_MS)
    })
    // Khung đổi cỡ, hoặc `configure` của Canvas kéo DPR về khoảng của tier: đặt lại đúng mức
    const unsubscribeStore = store.subscribe(apply)
    apply()
    return () => {
      window.clearTimeout(timer)
      unsubscribeFrames()
      unsubscribeStore()
    }
  }, [store, min, max, maxPixels])

  return null
}
