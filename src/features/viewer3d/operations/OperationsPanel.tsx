import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { placementById } from '../placement-index'
import { AxleLoadPanel } from '../overlays/AxleLoadPanel'
import { RestraintPanel, StopMetricsPanel } from '../overlays/PlanIndicators'
import { StopTimesPanel } from '../overlays/StopTimesPanel'
import { DARK_FIELD, DARK_SUBCARD, MUTED } from '../panels/scene-ui'
import { BlockerPanel } from './BlockerPanel'
import { GravityPanel } from './GravityCards'
import { BlockerToggle, OrderSummary, UnloadingTitle, type PanelProps } from './UnloadingPanel'

/**
 * Tab "Vận hành" của hộp thông tin: điểm giao đang mô phỏng, thứ tự xếp/dỡ, kiện chắn lối dỡ, rồi các chỉ số của phương án đang xem
 * (Spec vật lý 10.2–10.3): bảng giờ đến, mức hạn và thời gian dỡ của từng điểm giao, chỗ nằm trên thùng của hàng từng điểm, cảnh báo ổn
 * định khi phanh và vào cua, rồi hai số tham khảo — tải trục và trọng tâm hàng G của hàng ở bước đang xem.
 */
export function OperationsPanel({ state, operations, onSelect, onEdit }: PanelProps) {
  const t = useT()
  const { focusStop, cargo } = operations
  const mock = state.sceneModel.isMockResult
  const stop = state.sceneModel.stops.find((p) => p.number === focusStop)
  return <div className="flex flex-col gap-4 p-4 text-body-lg xl:text-body">
    <label className="flex flex-col gap-2 md:hidden">{t('viewer.operations.stop')}
      <select aria-label={t('viewer.toolbar.focusStop')} value={focusStop ?? ''} onChange={(e) => operations.setFocusStop(e.target.value ? Number(e.target.value) : null)} className={DARK_FIELD}>
        {operations.kind === 'loading' ? <option value="">{t('viewer.toolbar.allStops')}</option> : null}
        {state.sceneModel.stops.map((s) => <option key={s.number} value={s.number}>{t('common.stopWithName', { number: s.number, name: s.name })}</option>)}
      </select>
    </label>
    <div>
      <h2 className="font-display text-h3 font-[650] text-sky-text">{stop ? t('viewer.operations.stopOf', { number: stop.number, total: state.sceneModel.stops.length }) : t('viewer.operations.allStops')}</h2>
      <p>{stop?.name ?? t('viewer.operations.simulatedPlan')}</p>
      {stop ? <p className={cn('mt-1', MUTED)}>{t('viewer.operations.earlierHidden')}</p> : null}
    </div>
    {operations.kind === 'loading' ? <p className={MUTED}>{t('viewer.operations.loadingLegend')}</p> : null}
    <div className={cn('p-3', DARK_SUBCARD)}>
      <p className="mb-2 font-semibold text-sky-text">{operations.kind === 'unloading' ? <UnloadingTitle operations={operations} /> : t('viewer.operations.loadingOrder')}</p>
      <OrderSummary state={state} operations={operations} onSelect={onSelect} />
    </div>
    <BlockerToggle operations={operations} />
    {operations.inspectBlockers ? <BlockerPanel tone="dark" target={placementById(state.placements, operations.semantics.inspectionId)}
      lifo={operations.semantics.lifo} onSelect={onSelect} onEdit={onEdit} /> : null}
    {operations.kind === 'unloading' ? <p className={MUTED}>{t('viewer.operations.blockers.corridor')}</p> : null}
    {/* Giờ đến của tuyến do máy chủ tính thì không mang MOCK RESULT; thời gian dỡ luôn là ước tính của Planner */}
    <StopTimesPanel stops={state.sceneModel.stops} timing={state.timing} mock={mock} />
    <StopMetricsPanel plan={state.planMetrics} stops={state.sceneModel.stops} isMockResult={mock} />
    <RestraintPanel plan={state.planMetrics} isMockResult={mock} />
    {/* Tải trục là ước lượng tính ở FE trên hàng ở bước đang xem (`cargo`, cùng tập với dấu G). Phương án của máy chủ có số tải trục
        của cả phương án ở tab Chỉ số nên chỉ có panel này khi đang dừng giữa lượt, nhãn "Ước tính". */}
    {mock || cargo.at
      ? <AxleLoadPanel vehicle={state.sceneModel.vehicle} placements={cargo.placements} at={cargo.at} tag={mock ? 'mock' : 'estimate'} />
      : null}
    <GravityPanel cargo={cargo} vehicle={state.sceneModel.vehicle} />
  </div>
}
