import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { DockBay } from '../../dock-types'
import { MotionToggle } from '../MotionToggle'
import { panelSpace } from '../panel-space'
import { useElementSize, type ElementSize } from '../useElementSize'
import type { SceneMotion } from '../useSceneMotion'
import { YardDoor } from './YardDoor'
import { YardRoadStrip } from './YardRoadStrip'
import { onTheRoad } from './yard-road'
import { doorLook, openCamera, yardLayout, type Light } from './yard-view'
import { MAX_BEATS } from './useOpening'
import { useYardRail } from './useYardRail'

/** Dải đường chỉ có khi phần sân phía trên còn đủ cao để đọc bảng của cửa. */
const YARD_MIN_PX = 420
const stripHeight = (height: number) => {
  const wanted = Math.round(Math.min(150, Math.max(96, height * 0.2)))
  return height - wanted >= YARD_MIN_PX ? wanted : 0
}

/** Sân nhìn từ trong kho: dãy cửa cuộn ngang, máy quay tiến vào cửa đang mở, dải đường với các xe đang chạy. */
export function YardStage({ view, bays, selected, light, motion, isLit, onSelect }: {
  /** Khung nhìn thấy được: thấp hơn sân khi bảng thông tin nằm dưới. */
  view: ElementSize | null
  bays: readonly DockBay[]
  selected: DockBay | null
  light: Light
  motion: SceneMotion
  /** Lượt mở màn đã xong. */
  isLit: boolean
  onSelect: (code: string) => void
}) {
  const t = useT()
  const stage = useRef<HTMLDivElement>(null)
  const size = useElementSize(stage)
  const trucks = useMemo(() => onTheRoad(bays), [bays])

  const strip = size && trucks.length > 0 ? stripHeight(size.height) : 0
  const width = size?.width ?? 0
  const height = (size?.height ?? 0) - strip
  const doors = bays.length
  const panel = size ? panelSpace(size) : 0
  const layout = useMemo(() => (width > 0 ? yardLayout({ width, height, doors, panel }) : null), [width, height, doors, panel])
  const open = selected ? bays.findIndex((bay) => bay.code === selected.code) : -1
  const { rail, isDrawn, firstDrawn, openScroll, isPlaced, canLeft, canRight, scrollBy, onScroll } = useYardRail({ layout, width, doors, selected: open })

  // Lớp tối đứng nguyên ở cửa vừa khép trong lúc nhạt đi
  const [litDoor, setLitDoor] = useState(0)
  if (open >= 0 && open !== litDoor) setLitDoor(open)

  const camera = (): string | undefined => {
    if (!layout || !view || open < 0) return undefined
    const doorLeft = (layout.spare + open + 0.5) * layout.door
    const { x, y, scale } = openCamera({
      width: view.width,
      height: view.height,
      panel: panelSpace(view),
      metre: layout.metre,
      floor: layout.floor,
      yardHeight: height,
      doorCenter: doorLeft - openScroll,
    })
    return `translate3d(${x + openScroll * (1 - scale)}px, ${y}px, 0) scale(${scale})`
  }

  const cells = layout ? Array.from({ length: doors + 2 * layout.spare }, (_, index) => bays[index - layout.spare] ?? null) : []
  const nudge = (side: -1 | 1) => {
    const label = t(side < 0 ? 'dockYard.scene.left' : 'dockYard.scene.right')
    const Icon = side < 0 ? ChevronLeft : ChevronRight
    return (
      <Button variant="glass" size="icon" aria-label={label} title={label} onClick={() => scrollBy(side)} className={cn('yard-nudge', side < 0 ? 'left-4' : 'right-4')}>
        <Icon aria-hidden strokeWidth={1.5} />
      </Button>
    )
  }
  // Nút dừng chỉ có khi đang có thứ chạy lặp: dải đường, hoặc băng chuyền ở một cửa nhìn thấy được
  const loops = selected ? doorLook(selected).belt : strip > 0 || bays.some((bay) => doorLook(bay).belt)

  return (
    <>
      <div ref={stage} className="yard-stage">
        <div ref={rail} role="group" aria-label={t('dockYard.scene.yard')} className="yard-rail" onScroll={onScroll} inert={open >= 0}>
          {layout ? (
            <div className="yard-track" style={{ width: cells.length * layout.door, height, '--m': `${layout.metre}px`, '--floor': layout.floor } as CSSProperties}>
              <div className="yard-row" data-still={isPlaced ? undefined : ''} style={{ transform: camera() }}>
                {cells.map((bay, index) => (
                  <YardDoor
                    key={bay?.code ?? `wall-${index}`}
                    bay={bay}
                    drawn={isDrawn(index)}
                    order={Math.min(MAX_BEATS, Math.max(0, index - firstDrawn))}
                    isOpen={open >= 0 && index - layout.spare === open}
                    onSelect={onSelect}
                  />
                ))}
                <i aria-hidden className="yard-dim" style={{ '--at': `${(layout.spare + litDoor) * layout.door}px` } as CSSProperties} />
              </div>
            </div>
          ) : null}
        </div>
        {open < 0 && canLeft ? nudge(-1) : null}
        {open < 0 && canRight ? nudge(1) : null}
        {strip > 0 ? <YardRoadStrip trucks={trucks} width={width} height={strip} light={light} /> : null}
      </div>
      {loops && isLit ? <MotionToggle motion={motion} className="absolute bottom-4 left-4 z-20" /> : null}
    </>
  )
}
