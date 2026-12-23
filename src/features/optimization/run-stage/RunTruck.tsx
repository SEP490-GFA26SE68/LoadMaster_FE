import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { boxFacePoints, type IsoSize } from '@/lib/isometric'
import { slideFrom } from './run-motion'
import { dropDelays, type SampleLoad } from './run-truck-boxes'
import { crossSection, runView, type RunView } from './run-truck-shape'
import './run-stage.css'

/** Số lát của dải khối chạy vòng khi chưa có số nào. */
const WAVE_SLICES = 9

/**
 * Thùng xe của sân khấu chạy tối ưu, SVG tĩnh: xe vẽ một lần, chỉ các cột khối đổi theo số máy chủ báo. Khối mới rơi vào chỗ bằng CSS lúc
 * dựng; chiều dài đổi thì từng cột trượt từ chỗ cũ sang chỗ mới (Web Animations, chỉ `transform`) — không vẽ lại React theo khung hình.
 */
export const RunTruck = memo(function RunTruck({ size, load, usedLength, sweep, still, children }: {
  size: IsoSize
  /** `null`: chưa có số kiện — thùng rỗng và dải khối chạy vòng. */
  load: SampleLoad | null
  /** Chiều dài đã dùng (mét); `null` khi máy chủ chưa báo. */
  usedLength: number | null
  /** Số lượt tìm: đổi thì một vệt sáng quét dọc thùng. */
  sweep: number | null
  /** Giảm chuyển động: hình đứng yên. */
  still: boolean
  /** Cách xếp thật (`RunRealCargo`), vẽ thay khối mẫu. */
  children?: (view: RunView) => React.ReactNode
}) {
  const view = useMemo(() => runView(size), [size])
  return (
    <svg viewBox={view.viewBox} preserveAspectRatio="xMidYMid meet" aria-hidden className="block h-full w-full" data-run-truck>
      <TruckBack view={view} />
      {children ? children(view) : load === null ? (still ? null : <Wave size={size} view={view} />) : <SampleCargo load={load} view={view} still={still} />}
      {sweep === null || still ? null : <Sweep key={sweep} size={size} view={view} />}
      <TruckFront view={view} />
      {usedLength === null ? null : <LengthMark size={size} used={usedLength} view={view} still={still} />}
    </svg>
  )
})

const TruckBack = memo(function TruckBack({ view }: { view: RunView }) {
  return (
    <g className="stroke-border-dark" strokeWidth={1} strokeLinejoin="round">
      <polygon points={view.chassis} className="fill-n-600" />
      <polygon points={view.cab.top} className="fill-n-400" />
      <polygon points={view.cab.side} className="fill-n-200" />
      <polygon points={view.cab.door} className="fill-none stroke-n-400" />
      <polygon points={view.cab.window} className="fill-canvas-2" />
      <polygon points={view.shell.floor} className="fill-panel-dark" />
      <polygon points={view.shell.farWall} className="fill-panel-dark" />
      <polygon points={view.shell.sideWall} className="fill-canvas-2" />
      <polygon points={view.deck.left} className="fill-n-600" />
      <polygon points={view.deck.right} className="fill-n-700" />
    </g>
  )
})

const TruckFront = memo(function TruckFront({ view }: { view: RunView }) {
  return (
    <>
      <polyline points={view.roof} className="fill-none stroke-n-500" strokeWidth={1} strokeLinejoin="round" />
      <path d={view.posts} className="stroke-n-500" strokeWidth={1} />
      <path d={view.ticks} className="stroke-glass-dark-muted" strokeWidth={1} />
      {view.wheels.map((wheel) => (
        <g key={wheel.matrix} transform={wheel.matrix}>
          <circle r={wheel.radius} className="fill-n-800 stroke-border-dark" strokeWidth={1.5} />
          <circle r={wheel.radius * 0.5} className="fill-n-400" />
        </g>
      ))}
    </>
  )
})

/** Khối mẫu theo cột: vẽ xa trước gần sau (vách trước → cửa, vách xa → vách gần, sàn → nóc). */
function SampleCargo({ load, view, still }: { load: SampleLoad; view: RunView; still: boolean }) {
  const keys = useMemo(() => load.columns.flatMap((column, index) => column.boxes.map((_, slot) => `${index}-${slot}`)), [load])
  const [drawn, setDrawn] = useState<{ keys: readonly string[]; delays: ReadonlyMap<string, number> }>({ keys: [], delays: new Map() })
  if (drawn.keys !== keys) setDrawn({ keys, delays: dropDelays(drawn.keys, keys) })
  return load.columns.map((column, index) => (
    <CargoColumn key={index} x={column.x} view={view} still={still}>
      {column.boxes.map((box, slot) => ({ box, slot })).sort((a, b) => a.box.y - b.box.y || a.box.z - b.box.z).map(({ box, slot }) => {
        const faces = boxFacePoints({ ...box, x: column.x, length: column.length }, view.project)
        return (
          <Dropped key={slot} delay={drawn.delays.get(`${index}-${slot}`) ?? 0} still={still}>
            <polygon points={faces.left} className="fill-azure-500" />
            <polygon points={faces.right} className="fill-azure-700" />
            <polygon points={faces.top} className="fill-azure-200" />
          </Dropped>
        )
      })}
    </CargoColumn>
  ))
}

/** Một cột khối: `x` đổi thì trượt từ chỗ đang đứng sang chỗ mới. */
function CargoColumn({ x, view, still, children }: { x: number; view: RunView; still: boolean; children: React.ReactNode }) {
  const ref = useRef<SVGGElement>(null)
  const last = useRef(x)
  useLayoutEffect(() => {
    const from = last.current
    last.current = x
    if (from !== x && !still) slideFrom(ref.current, view.along(from - x))
  }, [x, view, still])
  return <g ref={ref} data-run-column strokeWidth={0.75} strokeLinejoin="round" className="stroke-canvas-1">{children}</g>
}

/** Một khối: độ trễ chốt lúc dựng, nên lần vẽ sau không làm khối cũ rơi lại. */
function Dropped({ delay, still, children }: { delay: number; still: boolean; children: React.ReactNode }) {
  const [start] = useState(delay)
  return <g data-run-box className={still ? undefined : 'run-drop'} style={still ? undefined : { animationDelay: `${start}ms` }}>{children}</g>
}

/** Chưa có số: một dải khối thấp chạy từ vách trước ra cửa rồi lặp lại — không dừng ở mức đầy nào. */
function Wave({ size, view }: { size: IsoSize; view: RunView }) {
  const length = size.length / WAVE_SLICES
  return Array.from({ length: WAVE_SLICES }, (_, index) => {
    const faces = boxFacePoints({ x: index * length + 0.02, y: 0.02, z: 0, length: length - 0.04, width: size.width - 0.04, height: size.height * 0.3 }, view.project)
    return (
      <g key={index} data-run-wave className="run-wave stroke-canvas-1" style={{ animationDelay: `${index * 200}ms` }}>
        <polygon points={faces.left} className="fill-azure-500" />
        <polygon points={faces.right} className="fill-azure-700" />
        <polygon points={faces.top} className="fill-azure-200" />
      </g>
    )
  })
}

/** Một vệt sáng quét dọc thùng: máy vừa thử thêm các lượt xếp mới. */
function Sweep({ size, view }: { size: IsoSize; view: RunView }) {
  const end = view.along(size.length)
  const style = { '--run-x': `${end.x.toFixed(1)}px`, '--run-y': `${end.y.toFixed(1)}px` } as React.CSSProperties
  return <polygon points={crossSection(size, 0, view.project)} data-run-sweep className="run-sweep fill-azure-200 stroke-azure-50" strokeWidth={1.5} style={style} />
}

/** Khoảng thùng đã dùng: đoạn sáng ở mép sàn gần và khung mặt cắt tại đúng chiều dài đó. */
function LengthMark({ size, used, view, still }: { size: IsoSize; used: number; view: RunView; still: boolean }) {
  const ref = useRef<SVGGElement>(null)
  const last = useRef(used)
  useLayoutEffect(() => {
    const from = last.current
    last.current = used
    if (from !== used && !still) slideFrom(ref.current, view.along(from - used))
  }, [used, view, still])
  return (
    <>
      <path d={`M${view.project(0, size.width, 0)}L${view.project(used, size.width, 0)}`} className="stroke-cyan-300" strokeWidth={3} strokeLinecap="round" />
      <g ref={ref} data-run-length>
        <polygon points={crossSection(size, used, view.project)} className="fill-none stroke-cyan-300" strokeWidth={1.5} strokeDasharray="5 4" />
      </g>
    </>
  )
}
