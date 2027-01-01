import { useEffect, useRef } from 'react'
import { Badge } from '@/components/ui/Badge'
import { useFormat, useT } from '@/lib/i18n'
import type { DockPlan } from '../../dock-plans'
import type { InspectLayout } from './inspect-view'
import { paintCargo, type Frame } from './paint-cargo'
import { paintLogo, paintTruck } from './paint-truck'
import { readPalette } from './palette'
import { TRUCK_FRAME, truckWidth } from './truck-parts'
import type { InspectArt } from './useInspectArt'

export type DrawnPlan = DockPlan & { readonly thumbnail: NonNullable<DockPlan['thumbnail']> }

/** Màn có mật độ điểm ảnh cao vẽ tối đa gấp đôi: nét hơn nữa mắt không thấy mà tốn gấp bội. */
const MAX_DPR = 2

/** Một phương án: xe mở vách thấy hàng đúng chỗ đã lưu, phía trên là chính xe đó còn kín, lộ dần theo vạch soi. Chỉ là hình. */
export function InspectLane({ plan, order, stops, layout, art }: { plan: DrawnPlan; order: number; stops: number; layout: InspectLayout; art: InspectArt }) {
  const t = useT()
  const format = useFormat()
  const inside = useRef<HTMLCanvasElement>(null)
  const outside = useRef<HTMLCanvasElement>(null)
  const { container, boxes } = plan.thumbnail
  const { metre, top } = layout
  const width = truckWidth(container) * metre
  const height = (top - TRUCK_FRAME.bottom) * metre

  useEffect(() => {
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1)
    const frame: Frame = { metre, x: (u) => (u - TRUCK_FRAME.left) * metre, y: (v) => (top - v) * metre }
    const pen = (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return null
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      const context = canvas.getContext('2d')
      context?.scale(dpr, dpr)
      if (context) context.imageSmoothingQuality = 'high'
      return context
    }
    // Mỗi làn vẽ ở một lượt riêng: ba phương án 1.000 kiện trong cùng một lượt là một quãng đứng hình thấy được
    const timer = window.setTimeout(() => {
      const opened = pen(inside.current)
      if (opened && inside.current) {
        paintTruck(opened, frame, art.open, container, dpr)
        paintCargo(opened, frame, container, boxes, stops, readPalette(inside.current))
      }
      const shut = pen(outside.current)
      if (shut) {
        paintTruck(shut, frame, art.closed, container, dpr)
        paintLogo(shut, frame, art.logo, container)
      }
    }, order * 24)
    return () => window.clearTimeout(timer)
  }, [art, boxes, container, height, metre, order, stops, top, width])

  const style = { width, height }
  return (
    <div className="inspect-lane" aria-hidden>
      <div className="inspect-bay" />
      <canvas ref={inside} className="inspect-truck" style={style} />
      <canvas ref={outside} className="inspect-truck inspect-closed" style={style} />
      <div className="inspect-label">
        <p className="inspect-name">
          {plan.label === null ? null : <span className="inspect-letter" data-approved={plan.approved || undefined}>{plan.label}</span>}
          {plan.objective === null ? null : <span className="inspect-goal">{t(`runs.objectives.${plan.objective}`)}</span>}
        </p>
        <p className="inspect-count"><b>{format.integer(plan.placed)}</b><span>{t('dockYard.scene.ofTotal', { total: format.integer(plan.total) })}</span></p>
        <p className="inspect-fill">
          {plan.volumePercent === null ? null : <span>{t('dockYard.focus.volume', { percent: format.percent(plan.volumePercent) })}</span>}
          {plan.approved ? <Badge shape="tag" tone="cyan">{t('dockYard.focus.approved')}</Badge> : null}
          {plan.stale ? <Badge shape="tag" tone="warning" outlined>{t('dockYard.focus.stale')}</Badge> : null}
        </p>
      </div>
    </div>
  )
}
