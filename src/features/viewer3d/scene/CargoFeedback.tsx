import { Line } from '@react-three/drei'
import { animated, useSpring } from '@react-spring/three'
import { useThree } from '@react-three/fiber'
import { memo, useMemo, useRef, type ComponentRef } from 'react'
import { readToken } from '@/lib/tokens'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { UNIT_BOX_EDGES } from './box-edges'
import { LINE_PROGRAM } from './line-program'
import { boxCenter, boxSize, type Vec3 } from './units'
import { SelectionLabel } from './SelectionLabel'
import { selectPulseGrowth, SELECT_PULSE_MS } from './select-pulse'

/** Độ đậm lúc viền vừa hiện; viền đậm dần tới 1. */
const FIRST_OPACITY = 0.35

/**
 * A bounded set of semantic outlines, never one React object for every cargo.
 * Kiện vừa được chọn có **một nhịp sáng một lần** (`select-pulse.ts`): viền nở ra vài cm quanh kiện rồi về sát kiện. Cha đặt `key`
 * theo **vai trò**, không theo kiện: bước phát lại đổi kiện "hiện tại" / "kế tiếp" chỉ đổi props — các `Line`, vật liệu và nhãn neo giữ
 * nguyên, không dựng lại mỗi bước. Hai spring chạy lại từ đầu (`reset`) khi `placement.id` đổi, nên đổi kiện vẫn là nhịp mới; vẽ lại
 * cùng kiện thì không. Giảm chuyển động thì không có nhịp. Vẫn đúng các `Line` như trước.
 */
export const CargoFeedback = memo(function CargoFeedback({ placement, innerWidthCm, role, reducedMotion, xray = false }: {
  placement: ScenePlacement; innerWidthCm: number; role: 'selected' | 'current' | 'next' | 'hover'; reducedMotion: boolean; xray?: boolean
}) {
  const invalidate = useThree((s) => s.invalidate)
  const id = placement.id
  const line = useRef<ComponentRef<typeof Line>>(null)
  // Độ đậm ghi thẳng vào **vật liệu**: `animated(Line)` chỉ ghi lên vật thể, viền đứng mãi ở độ đậm của lần vẽ đầu. Prop `opacity` là
  // hằng nên lần vẽ lại của React không đưa viền về mờ
  useSpring(() => ({ from: { opacity: FIRST_OPACITY }, to: { opacity: 1 }, reset: true, config: { duration: reducedMotion ? 100 : 180 },
    onChange: ({ value }) => { if (line.current) line.current.material.opacity = value.opacity; invalidate() } }), [id, reducedMotion, invalidate])
  const pulses = role === 'selected' && !reducedMotion
  const [pulse] = useSpring(() => ({ from: { p: pulses ? 0 : 1 }, to: { p: 1 }, reset: true, config: { duration: SELECT_PULSE_MS },
    immediate: !pulses, onChange: () => invalidate() }), [id, pulses, invalidate])
  const color = readToken(role === 'next' ? '--info' : role === 'current' ? '--highlight' : '--bg')
  const base = useMemo(() => boxSize(placement).map((v) => v + 0.008) as Vec3, [placement])
  const center = useMemo(() => boxCenter(placement, innerWidthCm), [placement, innerWidthCm])
  // Nhóm bọc viền co giãn quanh tâm kiện: hệ số mỗi trục để viền nở đúng `selectPulseGrowth` mét mỗi phía, kiện to hay nhỏ cũng vậy
  const grown = (axis: 0 | 1 | 2) => pulse.p.to((p) => 1 + selectPulseGrowth(p) * 2 / base[axis])
  return <group name={`feedback-${role}`}>
    <animated.group position={center} scale-x={grown(0)} scale-y={grown(1)} scale-z={grown(2)}>
      <Line ref={line} points={UNIT_BOX_EDGES} segments scale={base} color={color}
        lineWidth={role === 'hover' ? 1.5 : 2.5} {...LINE_PROGRAM} opacity={FIRST_OPACITY} raycast={noRaycast} />
      {xray ? <Line points={UNIT_BOX_EDGES} segments scale={base} color={color}
        lineWidth={1} {...LINE_PROGRAM} opacity={0.3} depthTest={false} depthWrite={false} raycast={noRaycast} /> : null}
    </animated.group>
    {role !== 'hover' ? <SelectionLabel placement={placement} innerWidthCm={innerWidthCm} role={role} /> : null}
  </group>
})

/** Viền không nhận tia chọn kiện: cùng một hàm qua các lần vẽ để R3F không gắn lại `raycast` mỗi lần. */
function noRaycast() { return null }
