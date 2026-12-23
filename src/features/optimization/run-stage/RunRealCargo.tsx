import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { boxFacePoints, shade, tint, type IsoBounds } from '@/lib/isometric'
import { stopColor } from '@/lib/stops'
import type { DrawnCargo } from './real-layout'
import { dropIn, MOVE_MS, slideFrom } from './run-motion'
import { dropDelays } from './run-truck-boxes'
import type { RunView } from './run-truck-shape'

/**
 * Từng kiện thật của cách xếp tốt nhất, màu theo điểm giao, thay khối mẫu của `RunTruck`. Kiện vẫn là chính nó ở cách xếp sau thì trượt
 * sang chỗ mới, kiện mới có mặt thì rơi vào chỗ — Web Animations, chỉ `transform` và `opacity`, React chỉ vẽ một lần mỗi cách xếp.
 */
export const RunRealCargo = memo(function RunRealCargo({ cargo, view, still }: { cargo: DrawnCargo; view: RunView; still: boolean }) {
  const [drawn, setDrawn] = useState<{ cargo: DrawnCargo | null; delays: ReadonlyMap<string, number> }>({ cargo: null, delays: new Map() })
  if (drawn.cargo !== cargo) {
    setDrawn({ cargo, delays: dropDelays(drawn.cargo?.boxes.map(({ key }) => key) ?? [], cargo.boxes.map(({ key }) => key)) })
  }
  return (
    <g data-run-cargo strokeWidth={0.75} strokeLinejoin="round" className="stroke-canvas-1">
      {cargo.boxes.map(({ key, box, stop }) => (
        <CargoBox key={key} box={box} stop={stop} delay={drawn.delays.get(key) ?? 0} view={view} still={still} />
      ))}
    </g>
  )
})

const CargoBox = memo(function CargoBox({ box, stop, delay, view, still }: { box: IsoBounds; stop: number; delay: number; view: RunView; still: boolean }) {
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
})
