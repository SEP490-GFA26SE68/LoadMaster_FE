import { useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import type { LightShadow, Object3D, Scene, WebGLRenderer } from 'three'
import { useSceneRig } from './scene-rig'
import { createShadowFollow, type ShadowCaster } from './shadow-follow'
import { createShadowTracker } from './shadow-signature'
import { createShadowThrottle } from './shadow-throttle'

/** Lượt bóng gần nhất của một renderer: số lần đã vẽ lại, chi phí của lượt đó và khung (`info.render.frame`) đã vẽ nó. */
export type ShadowPass = { passes: number; calls: number; triangles: number; frame: number }

const lastPass = new WeakMap<WebGLRenderer, ShadowPass>()

/** Lượt bóng gần nhất của renderer; `undefined` khi cảnh không có bóng theo yêu cầu (tier không bóng). Chỉ `PerfProbe` đọc. */
export const shadowPassOf = (gl: WebGLRenderer): ShadowPass | undefined => lastPass.get(gl)

/** Tắt mọi bóng của cảnh bằng cường độ — uniform, không phải khoá shader — và trả hàm bật lại đúng như cũ. */
function muteShadows(scene: Scene): () => void {
  const muted: { shadow: LightShadow; intensity: number }[] = []
  scene.traverse((object) => {
    const { shadow } = object as Object3D & { shadow?: LightShadow }
    if (!object.castShadow || !shadow) return
    muted.push({ shadow, intensity: shadow.intensity })
    shadow.intensity = 0
  })
  return () => { for (const entry of muted) entry.shadow.intensity = entry.intensity }
}

/** Một hẹn giờ duy nhất: đang hẹn thì lần hẹn sau bị bỏ qua (nợ cũ và nợ mới trả cùng lúc), vô hạn thì không hẹn. */
function createWake() {
  let timer: ReturnType<typeof setTimeout> | undefined
  const cancel = () => { clearTimeout(timer); timer = undefined }
  return {
    cancel,
    after(ms: number, run: () => void) {
      if (timer !== undefined || !Number.isFinite(ms)) return
      timer = setTimeout(() => { timer = undefined; run() }, Math.ceil(ms))
    },
  }
}

/**
 * Shadow map chỉ vẽ lại khi vật đổ bóng đổi (`shadow-signature.ts`). Mặc định three vẽ lại nó **mỗi** khung — xoay camera, rê chuột,
 * khung nét lúc nghỉ đều vẽ thêm một lượt 1.000 kiện vào bản đồ bóng 2048², dù đèn đứng yên và không vật nào đổi chỗ.
 *
 * Tắt `shadowMap.autoUpdate` và hỏi chữ ký trong `scene.onBeforeRender`: renderer gọi nó **sau** `scene.updateMatrixWorld()` và
 * **trước** lượt bóng của cùng lần vẽ, nên khung có lượt bóng thì bóng khớp vật của chính khung đó.
 *
 * Vật đổi chỗ ở mọi khung (kiện đang vào thùng) thì bóng vẽ lại nhiều nhất 12 lần một giây (`shadow-throttle.ts`): lần đổi trong quãng
 * chờ được ghi nợ, **một** hẹn giờ xin khung kế khi hết quãng. Bóng có thể chậm tới 83 ms lúc đang chuyển động, khung dừng luôn đúng.
 * `locked` giữ nguyên bản đồ bóng đang có và không xin khung nào; mở khoá thì trả nợ.
 *
 * Có `rig` (Planner) thì `rig.shadows.locked` khoá theo khung hình: xe đang lăn bánh không vẽ lại bóng, và ở mọi khung không có lượt
 * bóng, ma trận tra bóng đi theo thân xe (`shadow-follow`) nên bóng không trượt trên thùng khi thân nhún. Chỉ khoá khi đã có bản đồ.
 *
 * Lượt bóng chạy dưới số khung riêng (`info.render.frame` + 0,5). three đẩy dữ liệu của một vật lên card một lần cho mỗi số khung và
 * tăng số đó ngay trước lượt bóng, tức lượt bóng dùng mất số của lần vẽ sau: lần vẽ sau mà không có lượt bóng thì hiện ma trận, màu cũ.
 *
 * Ghi lại chi phí của lượt bóng gần nhất để số draw call của debug không nhảy giữa khung có và không có lượt bóng (`PerfProbe`). Gỡ
 * (tier không còn bóng, canvas dựng lại) thì trả renderer về mặc định của three.
 *
 * Khung vẽ **đầu tiên** không có lượt bóng: hình hiện ra trước, khung kế mới dịch shader chiều sâu và vẽ bóng. Bóng vẫn bật từ đầu
 * (bật sau là mọi shader dịch lại); cường độ 0 trong đúng khung đó vì chưa có bản đồ bóng nào để đọc. Ngoài lần này và lần trả nợ
 * không xin khung nào (giữ `frameloop="demand"`).
 */
export function ShadowOnDemand({ locked = false }: { locked?: boolean }) {
  const get = useThree((state) => state.get)
  const rig = useSceneRig()
  const [{ throttle, wake }] = useState(() => ({ throttle: createShadowThrottle(), wake: createWake() }))

  // Đọc renderer và cảnh qua `get` trong effect: đây là chỗ duy nhất ghi đè hành vi của chúng, không phải giá trị trả về từ hook
  useEffect(() => {
    const { gl, scene } = get()
    const shadowMap = gl.shadowMap
    const tracker = createShadowTracker()
    const follow = createShadowFollow()
    const previous = scene.onBeforeRender
    const render = shadowMap.render
    let first = true
    let owed = false
    let unmute: (() => void) | null = null
    shadowMap.autoUpdate = false
    shadowMap.needsUpdate = false
    scene.onBeforeRender = function (this: Scene, ...args: Parameters<Scene['onBeforeRender']>) {
      previous.apply(this, args)
      if (first) {
        first = false
        unmute = muteShadows(scene)
        get().invalidate()
        return
      }
      unmute?.()
      unmute = null
      const body = rig?.body.current
      if (body) follow.apply(body)
      if (rig?.shadows.locked && follow.ready) return
      if (tracker.changed(scene)) owed = true
      if (!owed) return
      const answer = throttle.request(performance.now())
      owed = answer !== 'now'
      if (answer !== 'now') return wake.after(answer.afterMs, () => get().invalidate())
      wake.cancel()
      shadowMap.needsUpdate = true
    }
    shadowMap.render = function (...args: Parameters<typeof render>) {
      if (!shadowMap.enabled || !shadowMap.needsUpdate || args[0].length === 0) return render.apply(this, args)
      const { calls, triangles, frame } = gl.info.render
      gl.info.render.frame = frame + 0.5
      render.apply(this, args)
      if (rig?.body.current) follow.capture(args[0] as unknown as ShadowCaster[], rig.body.current)
      gl.info.render.frame = frame
      lastPass.set(gl, {
        passes: (lastPass.get(gl)?.passes ?? 0) + 1,
        calls: gl.info.render.calls - calls,
        triangles: gl.info.render.triangles - triangles,
        frame,
      })
    }
    return () => {
      wake.cancel()
      unmute?.()
      scene.onBeforeRender = previous
      shadowMap.render = render
      shadowMap.autoUpdate = true
      shadowMap.needsUpdate = true
      lastPass.delete(gl)
    }
  }, [get, rig, throttle, wake])

  useEffect(() => {
    if (!locked) return
    throttle.lock()
    wake.cancel()
    return () => { if (throttle.unlock()) get().invalidate() }
  }, [locked, get, throttle, wake])

  return null
}
