import { Line } from '@react-three/drei'
import { useSpring } from '@react-spring/three'
import { useThree } from '@react-three/fiber'
import { useMemo, useRef, useState, useSyncExternalStore, type ComponentRef } from 'react'
import { readToken } from '@/lib/tokens'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { LINE_PROGRAM } from '../scene/line-program'
import { SELECT_PULSE_MS } from '../scene/select-pulse'
import { flashEdges, flashOpacity, rejectionOf } from './drop-rejected'
import type { PreviewStore } from './preview-store'

/**
 * Đặt kiện bị từ chối vì vướng kiện khác (chồng lên, đè lên kiện không cho xếp chồng…): các kiện vướng loé viền đỏ **một nhịp**, thấy
 * được cả khi bị kiện khác che. Mọi viền gộp một `Line`, hết nhịp thì không vẽ nữa. Chỉ nghe lần bị từ chối của kho xem trước, nên lúc
 * đang kéo không vẽ lại gì. Giảm chuyển động: viền hiện yên trong đúng quãng đó.
 */
export function RejectFlash({ store, placements, innerWidthCm, reducedMotion }: {
  store: PreviewStore; placements: readonly ScenePlacement[]; innerWidthCm: number; reducedMotion: boolean
}) {
  // Lần bị từ chối có từ trước khi proxy này dựng (vừa chọn kiện khác, vừa đổi mặt phẳng kéo) không loé lại
  const [earlier] = useState(() => store.getSnapshot())
  const latest = useSyncExternalStore(store.subscribe, () => rejectionOf(store.getSnapshot()))
  const rejection = latest === earlier ? null : latest
  const invalidate = useThree((s) => s.invalidate)
  const line = useRef<ComponentRef<typeof Line>>(null)
  // Không có lần bị từ chối nào thì không chạy nhịp nào: khung 3D đang nghỉ vẫn nghỉ. Độ đậm ghi thẳng vào **vật liệu**: `animated(Line)`
  // chỉ ghi lên vật thể, vật liệu giữ nguyên độ đậm của lần vẽ đầu
  useSpring(() => ({ from: { p: 0 }, to: { p: 1 }, reset: true, immediate: !rejection, config: { duration: SELECT_PULSE_MS },
    onChange: ({ value }) => {
      if (line.current) {
        line.current.material.opacity = flashOpacity(value.p, reducedMotion)
        line.current.visible = value.p < 1
      }
      invalidate()
    } }), [rejection, reducedMotion, invalidate])
  const points = useMemo(() => rejection ? flashEdges(placements, rejection.result.blockerIds, innerWidthCm) : [], [rejection, placements, innerWidthCm])
  if (points.length === 0) return null
  return <Line ref={line} name="reject-flash" points={points} segments color={readToken('--danger')} lineWidth={3} {...LINE_PROGRAM}
    depthTest={false} depthWrite={false} renderOrder={4} opacity={0} raycast={noRaycast} />
}

/** Viền không nhận tia chọn kiện. */
function noRaycast() { return null }
