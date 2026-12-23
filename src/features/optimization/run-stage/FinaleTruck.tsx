import { memo, useMemo, type CSSProperties } from 'react'
import type { RevisionThumbnail } from '@/components/revision-thumbnail'
import type { IsoFace } from '@/lib/isometric'
import { finaleFigure } from './finale-figure'

/**
 * Thùng xe của một thẻ ở cảnh kết: kiện của phương án rơi vào chỗ thành vài lượt, xa trước gần sau. Mỗi lượt là một chuyển động nên hình
 * hàng trăm kiện vẫn chỉ có mười hai phần tử chạy.
 */
export const FinaleTruck = memo(function FinaleTruck({ thumbnail, label, startMs, spanMs, className }: {
  thumbnail: RevisionThumbnail
  label: string
  /** Mốc rơi của lượt đầu, và quãng rải tới lượt cuối. */
  startMs: number
  spanMs: number
  className?: string
}) {
  const { viewBox, shell, front, roof, waves } = useMemo(() => finaleFigure(thumbnail), [thumbnail])
  const last = Math.max(1, waves.length - 1)
  return (
    <svg viewBox={viewBox} preserveAspectRatio="xMidYMid meet" className={className} role="img" aria-label={label}>
      {shell.map(faceShape)}
      {waves.map((faces, index) => (
        <g key={index} className="run-finale-drop" style={{ '--drop-at': `${Math.round(startMs + (index / last) * spanMs)}ms` } as CSSProperties}>
          {faces.map(faceShape)}
        </g>
      ))}
      {front ? faceShape(front, 0) : null}
      <polyline points={roof} className="fill-none stroke-white/30" strokeWidth={0.8} strokeDasharray="2 2" />
    </svg>
  )
})

const faceShape = (face: IsoFace, index: number) => (
  <polygon key={index} points={face.points} fill={face.fill} stroke={face.stroke} strokeWidth={face.strokeWidth} strokeLinejoin="round" />
)
