import { useMemo } from 'react'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { useT } from '@/lib/i18n'
import { boxFaces } from '@/lib/isometric'
import { stopColor } from '@/lib/stops'
import { readToken } from '@/lib/tokens'
import { FIGURE_HEIGHT, FIGURE_WIDTH, orientationFigure } from './orientation-figure-geometry'

/**
 * Hình minh hoạ hướng đặt theo mã Spec (LM-060): kiện đúng tỉ lệ kích thước đã xoay, đứng trong một góc thùng xe (sàn ván, vách trước,
 * vách bên, cánh cửa mở). Mũi tên đậm trên sàn chỉ ra cửa sau, mũi tên xanh mọc từ mặt trên gốc của kiện — lên trên với LWH/WLH, sang
 * vách bên với LHW/WHL, dọc thùng với HLW/HWL.
 */
export function OrientationFigure({ placement }: {
  placement: Pick<ScenePlacement, 'lengthCm' | 'widthCm' | 'heightCm' | 'orientation'> & { readonly stop: number | null }
}) {
  const t = useT()
  const { figure, faces } = useMemo(() => {
    const figure = orientationFigure(placement)
    const color = placement.stop === null ? readToken('--n-400') || '#9BADB3' : stopColor(placement.stop)
    const box = { x: 0, y: 0, z: 0, length: figure.l, width: figure.w, height: figure.h, color }
    return { figure, faces: boxFaces(box, figure.project, { stroke: 'rgba(0,0,0,.28)', strokeWidth: 1, topTint: 0.14 }) }
  }, [placement])
  const label = { fontFamily: 'var(--font-sans)', fontSize: 20, paintOrder: 'stroke', stroke: 'var(--surface)', strokeWidth: 5, strokeLinejoin: 'round' } as const

  return (
    <svg
      width={FIGURE_WIDTH}
      height={FIGURE_HEIGHT}
      viewBox={`0 0 ${FIGURE_WIDTH} ${FIGURE_HEIGHT}`}
      className="block h-auto w-70 max-w-full flex-none"
      role="img"
      aria-label={t('warehouse.figure.label', { orientation: t(`warehouse.orientations.${placement.orientation}`) })}
    >
      <polygon points={figure.leaf} className="fill-n-200 stroke-n-400" strokeWidth={1} strokeLinejoin="round" />
      <polygon points={figure.sideWall} className="fill-n-100 stroke-n-300" strokeWidth={1} strokeLinejoin="round" />
      <polygon points={figure.frontWall} className="fill-n-200 stroke-n-300" strokeWidth={1} strokeLinejoin="round" />
      {figure.ribs.map((points) => <polyline key={points} points={points} className="fill-none stroke-n-300" strokeWidth={1} />)}
      <polygon points={figure.floor} className="fill-bg stroke-n-400" strokeWidth={1} strokeLinejoin="round" />
      {figure.planks.map((points) => <polyline key={points} points={points} className="fill-none stroke-n-200" strokeWidth={1} />)}
      <polyline points={figure.post} className="fill-none stroke-n-600" strokeWidth={4} strokeLinecap="round" />
      <polyline points={figure.sill} className="fill-none stroke-n-600" strokeWidth={4} strokeLinecap="round" />
      <polygon points={figure.shadow} className="fill-n-900 opacity-15" />
      {faces.map((face) => (
        <polygon key={face.points} points={face.points} fill={face.fill} stroke={face.stroke} strokeWidth={face.strokeWidth} strokeLinejoin="round" />
      ))}
      <polyline points={figure.door} className="fill-none stroke-ink-strong" strokeWidth={3} strokeLinecap="round" />
      <polygon points={figure.doorHead} className="fill-ink-strong" />
      <polyline points={figure.top} className="fill-none stroke-primary" strokeWidth={4} strokeLinecap="round" />
      <circle cx={figure.tip.x} cy={figure.tip.y} r={6} className="fill-primary" />
      <text x={figure.doorLabel.x} y={figure.doorLabel.y} textAnchor="middle" fontWeight="600" fill="var(--text)" {...label}>{t('warehouse.figure.door')}</text>
      <text x={figure.frontLabel.x} y={figure.frontLabel.y} fill="var(--text-2)" {...label}>{t('warehouse.figure.front')}</text>
    </svg>
  )
}
