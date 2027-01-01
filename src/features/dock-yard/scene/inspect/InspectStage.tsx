import { ChevronsLeftRight } from 'lucide-react'
import { useMemo, useRef, type CSSProperties } from 'react'
import { useT } from '@/lib/i18n'
import { MockTag } from '../../MockTag'
import type { ElementSize } from '../useElementSize'
import { InspectLane, type DrawnPlan } from './InspectLane'
import { inspectLayout } from './inspect-view'
import { BAY_IMAGE, type InspectArt } from './useInspectArt'
import { useScan } from './useScan'
import './inspect.css'

/**
 * Soi ba phương án: mỗi phương án một xe, cửa sau thẳng hàng, một vạch soi chạy chung mở vách cả ba. Kéo ô trượt hay kéo ngay trên xe.
 * Số trên cảnh chỉ để nhìn cạnh hình; bản chữ của chúng là danh sách phương án của trang.
 */
export function InspectStage({ plans, stops, view, panel, art, reduced, isLeaving }: {
  plans: readonly DrawnPlan[]
  /** Số điểm giao của chuyến. */
  stops: number
  view: ElementSize
  panel: number
  art: InspectArt
  reduced: boolean
  isLeaving: boolean
}) {
  const t = useT()
  const stage = useRef<HTMLDivElement>(null)
  const slider = useRef<HTMLInputElement>(null)
  const { width, height } = view
  const layout = useMemo(() => inspectLayout({ width, height, panel, holds: plans.map((plan) => plan.thumbnail.container) }), [width, height, panel, plans])
  const scan = useScan(stage, slider, { rear: layout.rear, run: layout.run, reduced })

  const numbers = { '--m': layout.metre, '--rear': layout.rear, '--run': layout.run, '--lane': layout.lane, '--bar': layout.bar, '--label': layout.label }
  const style: CSSProperties = Object.fromEntries(Object.entries(numbers).map(([name, value]) => [name, `${value}px`]))
  return (
    <div
      ref={stage}
      className="inspect"
      data-compact={layout.compact || undefined}
      data-leaving={isLeaving || undefined}
      inert={isLeaving}
      style={{ ...style, '--img-bay': `url("${BAY_IMAGE}")` } as CSSProperties}
    >
      <div className="inspect-lanes" {...scan.pointer}>
        {plans.map((plan, order) => <InspectLane key={plan.id} plan={plan} order={order} stops={stops} layout={layout} art={art} />)}
        <i className="inspect-line" aria-hidden />
      </div>
      <div className="inspect-bar">
        <div className="inspect-note">
          {plans.some((plan) => plan.isMockResult) ? <MockTag /> : null}
          {layout.compact ? null : <span>{t('dockYard.scene.cargoNote')}</span>}
        </div>
        <div className="inspect-track">
          <input ref={slider} type="range" min={0} max={100} defaultValue={0} aria-label={t('dockYard.scene.scan')} onChange={(event) => scan.onSlide(event.currentTarget.valueAsNumber)} />
          <i className="inspect-knob" aria-hidden><ChevronsLeftRight strokeWidth={2} /></i>
          <span aria-hidden>{t('dockYard.scene.rearDoor')}</span>
          <span aria-hidden>{t('dockYard.scene.cabEnd')}</span>
        </div>
      </div>
    </div>
  )
}
