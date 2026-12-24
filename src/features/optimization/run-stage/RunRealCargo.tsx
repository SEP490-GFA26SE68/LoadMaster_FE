import { memo, startTransition, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { boxFacePoints, shade, tint, type IsoBounds } from '@/lib/isometric'
import { stopColor } from '@/lib/stops'
import { samePlace, type DrawnCargo } from './real-layout'
import { dropIn, MOVE_MS, slideFrom } from './run-motion'
import { dropDelays, WAVE_MS, waveOf } from './run-truck-boxes'
import type { RunView } from './run-truck-shape'

/**
 * Từng kiện thật của cách xếp tốt nhất, màu theo điểm giao, thay khối mẫu của `RunTruck`. Kiện vẫn là chính nó ở cách xếp sau thì trượt
 * sang chỗ mới, kiện mới có mặt thì rơi vào chỗ — Web Animations, chỉ `transform` và `opacity`, React chỉ vẽ một lần mỗi cách xếp.
 * Hàng trăm kiện tốn hơn một khung hình: React dựng ngầm từng lát, kiện mới vào trang theo từng nhóm đúng lúc nhóm đó rơi, và cách xếp
 * sau chỉ vẽ lại kiện đổi chỗ.
 */
export const RunRealCargo = memo(function RunRealCargo({ cargo: latest, view, still }: { cargo: DrawnCargo; view: RunView; still: boolean }) {
  const cargo = useDeferredValue<DrawnCargo | null>(latest, null)
  const [drawn, setDrawn] = useState<{ cargo: DrawnCargo | null; delays: ReadonlyMap<string, number> }>({ cargo: null, delays: new Map() })
  const wave = useDropWave(drawn.delays, still)
  if (cargo === null) return null
  if (drawn.cargo !== cargo) {
    setDrawn({ cargo, delays: dropDelays(drawn.cargo?.boxes.map(({ key }) => key) ?? [], cargo.boxes.map(({ key }) => key)) })
  }
  return (
    <g data-run-cargo strokeWidth={0.75} strokeLinejoin="round" className="run-one-layer stroke-canvas-1">
      {cargo.boxes.map(({ key, box, stop }) => {
        const delay = drawn.delays.get(key) ?? 0
        const turn = waveOf(delay)
        return turn > wave ? null : <CargoBox key={key} box={box} stop={stop} delay={delay - turn * WAVE_MS} view={view} still={still} />
      })}
    </g>
  )
})

/** Nhóm kiện cuối cùng đã tới giờ rơi. Đưa cả trăm kiện vào trang trong một khung hình thì máy chậm đứng hình. */
function useDropWave(delays: ReadonlyMap<string, number>, still: boolean): number {
  const last = waveOf(Math.max(0, ...delays.values()))
  const [reached, setReached] = useState({ delays, wave: 0 })
  const wave = reached.delays === delays ? reached.wave : 0
  useEffect(() => {
    if (still || wave >= last) return
    const timer = window.setTimeout(() => startTransition(() => setReached({ delays, wave: wave + 1 })), WAVE_MS)
    return () => window.clearTimeout(timer)
  }, [delays, wave, last, still])
  return still ? last : wave
}

type CargoBoxProps = { box: IsoBounds; stop: number; delay: number; view: RunView; still: boolean }

/** `delay` chỉ dùng lúc kiện mới có mặt, nên nó đổi thì kiện không phải vẽ lại. */
const sameBox = (a: CargoBoxProps, b: CargoBoxProps) => a.stop === b.stop && a.view === b.view && a.still === b.still && samePlace(a.box, b.box)

const CargoBox = memo(function CargoBox({ box, stop, delay, view, still }: CargoBoxProps) {
  const ref = useRef<SVGGElement>(null)
  const last = useRef<IsoBounds>(null)
  const faces = useMemo(() => boxFacePoints(box, view.project), [box, view])
  const color = stopColor(stop)
  useLayoutEffect(() => {
    const from = last.current
    last.current = box
    if (still || from === box) return
    if (from === null) dropIn(ref.current, delay)
    else slideFrom(ref.current, view.shift(from.x - box.x, from.y - box.y, from.z - box.z), MOVE_MS)
  }, [box, delay, view, still])
  return (
    <g ref={ref} data-run-package>
      <polygon points={faces.left} fill={shade(color, 0.86)} />
      <polygon points={faces.right} fill={shade(color, 0.62)} />
      <polygon points={faces.top} fill={tint(color, 0.16)} />
    </g>
  )
}, sameBox)
