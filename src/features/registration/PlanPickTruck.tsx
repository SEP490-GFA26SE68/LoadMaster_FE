import { cn } from '@/lib/utils'

const COLUMNS = 6
const ROWS = 3
const FILLS = ['fill-stop-1', 'fill-stop-2', 'fill-stop-3'] as const

/** Xe tải nhỏ nhìn ngang trên thẻ gói của bước thanh toán: gói càng lớn thùng càng đầy. Chỉ để nhìn, số credit nằm ở chữ. */
export function PlanPickTruck({ fill }: { fill: number }) {
  const filled = Math.round(fill * COLUMNS * ROWS)
  return (
    <svg aria-hidden viewBox="0 0 160 52" className="mb-2.5 block h-11.5 w-full">
      <path d="M1 3v39h104V3" fill="none" strokeWidth={2} className="stroke-line-strong" />
      {Array.from({ length: COLUMNS * ROWS }, (_, index) => {
        const column = Math.floor(index / ROWS)
        return (
          <rect
            key={index}
            x={4 + column * 17}
            y={30 - (index % ROWS) * 12}
            width={15}
            height={10}
            rx={1.5}
            className={cn(index < filled ? FILLS[Math.floor(column / 2)] : 'fill-n-100')}
          />
        )
      })}
      <path d="M110 12h20l16 15v15h-36z" className="fill-cyan-500" />
      <path d="M126 16h4l10 11h-14z" className="fill-cyan-950" />
      <g strokeWidth={2} className="fill-n-900 stroke-n-300">
        <circle cx={20} cy={44} r={6} />
        <circle cx={84} cy={44} r={6} />
        <circle cx={128} cy={44} r={6} />
      </g>
    </svg>
  )
}
