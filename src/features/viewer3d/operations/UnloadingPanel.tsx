import { Eye, EyeOff } from 'lucide-react'
import { useMemo } from 'react'
import { Button } from '@/components/ui/Button'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { GLASS_PANEL, GLASS_PRESSED, MUTED } from '../panels/scene-ui'
import { placementById } from '../placement-index'
import type { LoadPlanViewerState } from '../useLoadPlanViewer'
import { BlockerPanel } from './BlockerPanel'
import { stopOrderConsistent } from './operations-model'
import type { OperationsState } from './useOperations'

export type PanelProps = {
  state: LoadPlanViewerState; operations: OperationsState; onSelect: (p: ScenePlacement) => void
  /** Chọn kiện chắn rồi vào Chỉnh sửa; vắng khi không được chỉnh phương án. */
  onEdit?: (p: ScenePlacement) => void
}

/**
 * Panel dỡ hàng nổi bên phải khung 3D từ 1.280 px (V2.3 Planner3DDoHang `.ops`): thứ tự dỡ, kiện chắn lối dỡ theo kiểm LIFO, ghi chú
 * hành lang và nút ẩn/hiện kiện chắn. Câu "đã tạm dừng" chỉ nằm ở HUD bên trái để không nói hai lần.
 */
export function UnloadingPanel({ state, operations, onSelect, onEdit }: PanelProps) {
  const t = useT()
  const stop = state.sceneModel.stops.find((p) => p.number === operations.focusStop)
  return <section aria-label={t('viewer.operations.panelLabel')} className={cn('flex min-h-0 flex-col overflow-y-auto text-body xl:text-small', GLASS_PANEL)}>
    <div className="flex items-baseline justify-between gap-3 px-4 pt-3.5 pb-2.5">
      <h2 className="font-display text-body font-[650] text-sky-text"><UnloadingTitle operations={operations} /></h2>
      {stop ? <span className={MUTED}>{t('viewer.operations.stopOf', { number: stop.number, total: state.sceneModel.stops.length })}</span> : null}
    </div>
    <div className="flex flex-col gap-3 px-3 pb-3.5">
      <OrderSummary state={state} operations={operations} onSelect={onSelect} />
      {operations.inspectBlockers ? <BlockerPanel tone="dark" target={placementById(state.placements, operations.semantics.inspectionId)}
        lifo={operations.semantics.lifo} onSelect={onSelect} onEdit={onEdit} /> : null}
      <p className={cn('px-1', MUTED)}>{t('viewer.operations.blockers.corridor')}</p>
      <BlockerToggle operations={operations} />
    </div>
  </section>
}

/** Tên của thứ tự dỡ: của kết quả, hay chỉ là gợi ý khi kết quả không có. */
export function UnloadingTitle({ operations }: Pick<PanelProps, 'operations'>) {
  const t = useT()
  return operations.unload.fromResult ? t('viewer.operations.unloadingOrder') : t('viewer.operations.suggestedUnloadingOrder')
}

/** Kiện hiện tại (bấm để chọn) và kế tiếp, chấm màu như nhãn neo; rồi câu kiểm thứ tự điểm giao. */
export function OrderSummary({ state, operations, onSelect }: Omit<PanelProps, 'onEdit'>) {
  const t = useT()
  const { current, next } = operations
  const consistent = useMemo(() => stopOrderConsistent(state.placements), [state.placements])
  const row = 'flex min-h-14 w-full items-center gap-2.5 rounded-md border border-glass-dark-border bg-sky-glass/60 px-2.5 text-left xl:min-h-8.5'
  return <div className="flex flex-col gap-1">
    {state.sceneModel.ordersRecomputed ? <p className={cn('mb-1', MUTED)}>{t('viewer.operations.ordersRecomputed')}</p> : null}
    {current ? <button type="button" onClick={() => onSelect(current)} className={cn(row, 'hover:bg-sky-glass-hover focus-visible:outline-2 focus-visible:outline-primary')}>
      <span aria-hidden className="size-2 flex-none rounded-full bg-highlight shadow-[0_0_8px_var(--highlight)]" />
      {t('viewer.operations.current', { id: current.id, stop: current.stop })}
    </button> : <p className="py-1">{t('viewer.operations.done')}</p>}
    {next ? <p className={row}><span aria-hidden className="size-2 flex-none rounded-full bg-cyan-400" />{t('viewer.operations.next', { id: next.id, stop: next.stop })}</p> : null}
    <p className={cn('mt-1.5 px-1', MUTED)}>{t(consistent ? 'viewer.operations.orderConsistent' : 'viewer.operations.orderInconsistent')}. {t('viewer.operations.orderScope')}</p>
  </div>
}

export function BlockerToggle({ operations }: Pick<PanelProps, 'operations'>) {
  const t = useT()
  return <Button variant="glass" aria-pressed={operations.inspectBlockers} onClick={() => operations.setInspectBlockers(!operations.inspectBlockers)}
    className={cn('h-14 w-full text-body-lg xl:h-8 xl:text-small', GLASS_PRESSED)}>
    {operations.inspectBlockers ? <EyeOff strokeWidth={1.5} /> : <Eye strokeWidth={1.5} />}
    {t(operations.inspectBlockers ? 'viewer.operations.blockers.toggleHide' : 'viewer.operations.blockers.toggleShow')}
  </Button>
}
