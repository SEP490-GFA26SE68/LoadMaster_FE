import { memo, useMemo, type CSSProperties } from 'react'
import type { RevisionThumbnail } from '@/components/revision-thumbnail'
import type { IsoFace } from '@/lib/isometric'
import { finaleShell, finaleWaves } from './finale-figure'
import { useTurn } from './useFinale'

/** Thùng xe của một thẻ ở cảnh kết: trống ngay từ đầu, tới lượt thẻ (`startMs`) thì hàng của phương án mới được dựng và rơi vào chỗ. */
export const FinaleTruck = memo(function FinaleTruck({ thumbnail, label, startMs, spanMs, className }: {
  thumbnail: RevisionThumbnail
  label: string
  /** Mốc dựng hàng của thẻ, và quãng rải từ lượt rơi đầu tới lượt cuối. */
  startMs: number
  spanMs: number
  className?: string
}) {
  const { container } = thumbnail
  const { viewBox, behind, front, roof } = useMemo(() => finaleShell(container), [container])
  const loading = useTurn(startMs)
  return (
    <svg viewBox={viewBox} preserveAspectRatio="xMidYMid meet" className={className} role="img" aria-label={label}>
      {behind.map(faceShape)}
      {loading ? <FinaleCargo thumbnail={thumbnail} spanMs={spanMs} /> : null}
      {front ? faceShape(front, 0) : null}
      <polyline points={roof} className="fill-none stroke-white/30" strokeWidth={0.8} strokeDasharray="2 2" />
    </svg>
  )
})

/** Mỗi lượt rơi là một chuyển động, nên hình hàng trăm kiện vẫn chỉ có mười hai phần tử chạy. */
const FinaleCargo = memo(function FinaleCargo({ thumbnail, spanMs }: { thumbnail: RevisionThumbnail; spanMs: number }) {
  const waves = useMemo(() => finaleWaves(thumbnail), [thumbnail])
  const last = Math.max(1, waves.length - 1)
  return (
    <g className="run-one-layer" stroke="rgba(0,0,0,.3)" strokeWidth={0.5} strokeLinejoin="round">
      {waves.map((paths, index) => (
        <g key={index} className="run-finale-drop" style={{ '--drop-at': `${Math.round((index / last) * spanMs)}ms` } as CSSProperties}>
          {paths.map(({ d, fill }, at) => <path key={at} d={d} fill={fill} />)}
        </g>
      ))}
    </g>
  )
})

const faceShape = (face: IsoFace, index: number) => (
  <polygon key={index} points={face.points} fill={face.fill} stroke={face.stroke} strokeWidth={face.strokeWidth} strokeLinejoin="round" />
)
