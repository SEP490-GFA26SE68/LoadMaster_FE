import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { usesSoftwareRenderer } from '../software-renderer'
import { whenGpuSettled } from './gpu-settled'

/** Quá mốc này thì vẽ luôn dù shader chưa dịch xong: khung đầu đứng như trước, nhưng không bao giờ là khung trống. */
export const SHADER_WARMUP_TIMEOUT_MS = 1_500

const nothing = () => {}

/**
 * Giữ quyền vẽ: R3F chỉ tự gọi `gl.render` khi không `useFrame` nào ưu tiên lớn hơn 0. Trong lúc giữ, lớp chứa canvas ẩn đi — nhãn
 * `<Html>` vẫn tính chỗ theo camera, mà camera thì chưa canh khung.
 */
function RenderHold() {
  const get = useThree((state) => state.get)
  useFrame(nothing, 1)
  useLayoutEffect(() => {
    const { events, gl } = get()
    const host = (events.connected ?? gl.domElement.parentElement) as HTMLElement | null
    if (host) host.style.visibility = 'hidden'
    return () => {
      if (host) host.style.visibility = ''
      get().invalidate()
    }
  }, [get])
  return null
}

/**
 * Dịch mọi shader của cảnh trước khung hình đầu tiên. Shader chỉ dịch song song với giao diện khi trong lúc đó **không có lần vẽ
 * nào** — vẽ là bắt trình duyệt chờ dịch xong —, nên thành phần này giữ quyền vẽ tới khi `compileAsync` báo xong **và card đã rảnh**
 * (`whenGpuSettled`: lần đầu mở app card còn đang vẽ giao diện của trang), hỏng hay quá hạn. Máy vẽ bằng bộ xử lý không có card nào để
 * chờ: ở đó câu trả lời luôn chậm và khung đầu chỉ trễ thêm tới hết hạn.
 *
 * Dịch ở khung đầu tiên của vòng lặp chứ không ở effect: lúc đó ảnh phản chiếu, màu từng kiện và số đèn đã vào cảnh, đúng khoá shader sẽ vẽ.
 * `onSent`: mọi shader đã giao cho trình duyệt, chưa dịch xong.
 */
export function ShaderWarmup({ onReady, onSent, timeoutMs = SHADER_WARMUP_TIMEOUT_MS }: { onReady: () => void; onSent?: () => void; timeoutMs?: number }) {
  const get = useThree((state) => state.get)
  const stage = useRef<'waiting' | 'compiling' | 'over'>('waiting')

  const finish = useCallback(() => {
    if (stage.current === 'over') return
    stage.current = 'over'
    onReady()
  }, [onReady])

  useEffect(() => {
    stage.current = 'waiting'
    const limit = setTimeout(finish, timeoutMs)
    return () => {
      clearTimeout(limit)
      stage.current = 'over'
    }
  }, [finish, timeoutMs])

  useFrame(() => {
    if (stage.current !== 'waiting') return
    stage.current = 'compiling'
    const { gl, scene, camera } = get()
    try {
      gl.compileAsync(scene, camera).then(
        () => {
          if (usesSoftwareRenderer()) finish()
          else whenGpuSettled(gl.getContext() as WebGL2RenderingContext, () => stage.current === 'compiling', finish)
        },
        finish,
      )
      onSent?.()
    } catch {
      // Mất ngữ cảnh giữa lúc dịch: `ContextLossWatch` lo phần báo, ở đây chỉ thôi giữ
      finish()
    }
  })

  return <RenderHold />
}

/** Giữ thêm đúng một lượt: đứng sau `children` trong cây nên effect của nó chạy khi effect canh khung của camera đã xong. */
function FramingHold({ onFramed }: { onFramed: () => void }) {
  useEffect(onFramed, [onFramed])
  return <RenderHold />
}

/**
 * Chỗ của camera: chỉ gắn khi shader đã dịch, nên chuyển động mở màn của nó không chạy hết phía sau khung trống. Camera canh khung
 * trong effect của nó, vì vậy quyền vẽ còn giữ thêm đúng một lượt — khung đầu tiên đã đúng góc nhìn.
 */
export function AfterWarmup({ children, onSent }: { children: ReactNode; onSent?: () => void }) {
  const [phase, setPhase] = useState<'compiling' | 'framing' | 'open'>('compiling')
  const handleReady = useCallback(() => setPhase('framing'), [])
  const handleFramed = useCallback(() => setPhase('open'), [])

  if (phase === 'compiling') return <ShaderWarmup onReady={handleReady} onSent={onSent} />
  return (
    <>
      {children}
      {phase === 'framing' ? <FramingHold onFramed={handleFramed} /> : null}
    </>
  )
}
