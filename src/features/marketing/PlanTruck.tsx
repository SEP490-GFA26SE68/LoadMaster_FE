import { useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { truckFill, type PlanLoad } from './plan-load'
import { truckDrawing, type TruckBox } from './truck-geometry'

/** Hình tĩnh, dựng một lần cho mọi thẻ. */
const DRAWING = truckDrawing()
/** Lượt xếp đầu của một thùng: kiện cuối bắt đầu rơi ở mốc này (giây), rơi 0,38 s — cả thùng ~0,8 s. */
const INTRO_SPREAD_S = 0.45

/**
 * Cách một kiện hiện ra, chốt lúc kiện được dựng: `intro` — rơi vào chỗ trong lượt xếp đầu khi khu thẻ vào khung nhìn (chờ cổng của
 * `RevealProvider`); `quick` — kiện thêm khi kéo thanh, hiện trong 220 ms; `none` — không chuyển động (giảm chuyển động, jsdom).
 */
export type TruckEnter = 'none' | 'intro' | 'quick'

function Box({ box, order, enter }: { box: TruckBox; order: number; enter: TruckEnter }) {
  // Chốt cách hiện lúc dựng: đổi pha sau lượt xếp đầu không làm kiện đã có chạy lại
  const [mode] = useState(enter)
  return (
    <g
      className={cn('plan-box', mode === 'intro' && 'reveal-piece')}
      data-enter={mode}
      data-stop={box.stop}
      style={{ '--i': order } as CSSProperties}
    >
      <polygon className="plan-box-left" points={box.faces.left} />
      <polygon className="plan-box-right" points={box.faces.right} />
      <polygon className="plan-box-top" points={box.faces.top} />
    </g>
  )
}

/**
 * Thùng xe đẳng cự trên thẻ gói ở Bảng giá: kiện (màu điểm giao `--stop-*`) lấp thùng theo mức dùng credit (`truckFill(load)`), vượt
 * credit thì thùng đầy và vài kiện tràn ra sau cửa. Hình `aria-hidden` — chữ dưới thùng (`PlanCard`) nói cùng con số. Kiện xếp theo thứ
 * tự từ vách trước ra cửa, vẽ xa trước gần sau. `delay` (giây): so le giữa các thẻ trong lượt xếp đầu.
 */
export function PlanTruck({ load, enter, delay, overlay }: { load: PlanLoad; enter: TruckEnter; delay: number; overlay?: string }) {
  const { inside, spill } = truckFill(load)
  const total = inside + spill
  const shown = DRAWING.slots.slice(0, inside).map((box, order) => ({ box, order })).toSorted((a, b) => a.box.depth - b.box.depth)
  const spilled = DRAWING.spill.slice(0, spill).map((box, k) => ({ box, order: inside + k })).toSorted((a, b) => a.box.depth - b.box.depth)
  const style = { '--card-delay': `${delay}s`, '--box-step': `${total > 1 ? INTRO_SPREAD_S / (total - 1) : 0}s` } as CSSProperties

  return (
    <div aria-hidden="true" className="plan-truck relative">
      <svg viewBox={DRAWING.viewBox} className="relative mx-auto block h-auto max-h-[230px] w-full max-w-[360px]" style={style} data-over={load.kind === 'over' || undefined}>
        {DRAWING.back.map((part) => <polygon key={part.key} className={part.className} points={part.points} />)}
        {shown.map(({ box, order }) => <Box key={box.key} box={box} order={order} enter={enter} />)}
        {DRAWING.front.map((part) => <polygon key={part.key} className={part.className} points={part.points} />)}
        {spilled.map(({ box, order }) => <Box key={box.key} box={box} order={order} enter={enter} />)}
      </svg>
      {overlay ? (
        <span className="plan-truck-overlay absolute top-[34%] left-[46%] -translate-x-1/2 rounded-full px-3 py-1 text-small font-semibold whitespace-nowrap">
          {overlay}
        </span>
      ) : null}
    </div>
  )
}
