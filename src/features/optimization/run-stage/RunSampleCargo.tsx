import { memo, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { slideFrom } from './run-motion'
import { columnPaths, drawColumns, type DrawnColumn, type SampleLoad } from './run-truck-boxes'
import type { RunView } from './run-truck-shape'

/**
 * Khối mẫu của `RunTruck`, theo cột, vẽ xa trước gần sau. Khối đã đứng yên của một cột gộp thành ba nét (ba màu mặt); chỉ khối vừa thêm
 * là phần tử riêng để rơi vào chỗ. Cột không đổi thì không vẽ lại, nên mỗi lần đọc chỉ động tới vài chục phần tử.
 */
export const RunSampleCargo = memo(function RunSampleCargo({ load, view, still }: { load: SampleLoad; view: RunView; still: boolean }) {
  const [drawn, setDrawn] = useState<{ load: SampleLoad | null; columns: readonly DrawnColumn[] }>({ load: null, columns: [] })
  const columns = drawn.load === load ? drawn.columns : drawColumns(drawn.columns, load.columns)
  if (drawn.load !== load) setDrawn({ load, columns })
  return <g className="run-one-layer">{columns.map((column, index) => <CargoColumn key={index} column={column} view={view} still={still} />)}</g>
})

/** Một cột khối: `x` đổi thì trượt từ chỗ đang đứng sang chỗ mới. */
const CargoColumn = memo(function CargoColumn({ column, view, still }: { column: DrawnColumn; view: RunView; still: boolean }) {
  const ref = useRef<SVGGElement>(null)
  const { x, count, settled, falls } = column
  const last = useRef(x)
  useLayoutEffect(() => {
    const from = last.current
    last.current = x
    if (from !== x && !still) slideFrom(ref.current, view.along(from - x))
  }, [x, view, still])
  return (
    <g ref={ref} data-run-column data-run-boxes={count} strokeWidth={0.75} strokeLinejoin="round" className="stroke-canvas-1">
      {settled === 0 ? null : <ColumnFaces {...columnPaths(column, 0, settled, view.project)} />}
      {falls.map(({ from, to, delay }) => (
        <g key={from} data-run-fall className={still ? undefined : 'run-drop'} style={still ? undefined : ({ '--drop-at': `${delay}ms` } as CSSProperties)}>
          <ColumnFaces {...columnPaths(column, from, to, view.project)} />
        </g>
      ))}
    </g>
  )
})

const ColumnFaces = ({ side, rear, top }: { side: string; rear: string; top: string }) => (
  <>
    <path d={side} className="fill-azure-500" />
    <path d={rear} className="fill-azure-700" />
    <path d={top} className="fill-azure-200" />
  </>
)
