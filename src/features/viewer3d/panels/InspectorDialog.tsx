import { Button } from '@/components/ui/Button'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { OperationsPanel } from '../operations/OperationsPanel'
import { CargoMarkLegend } from '../overlays/CargoMarkLegend'
import { ObstacleLegend } from '../overlays/ObstacleLegend'
import { SlicePanel } from '../overlays/SlicePanel'
import { StopLegend } from '../overlays/StopLegend'
import { VehicleSection } from '../vehicle/VehicleSection'
import { COLOR_MODES } from '../viewer-options'
import { InspectorShell } from './InspectorShell'
import { PackageListPanel } from './PackageListPanel'
import { PlanMetricsPanel } from './PlanMetricsPanel'
import { DARK_FIELD, GLASS_PRESSED, GlassSegmented, MUTED } from './scene-ui'
import type { InspectorProps } from './SceneInspector'
import { SelectedPackagePanel } from './SelectedPackagePanel'
import type { InspectorTab } from './WorkspaceToolbar'

/** Hộp thông tin "Chi tiết / Hiển thị" với các tab của nó. Gói tải lười: chỉ tới qua `inspector-chunk.ts`. */
export function InspectorDialog({ state, operations, tripId, colorContext, issues, onEdit, pin, onFocus, onSelect, tab, onTab, onClose, listSection,
  vehicleBodyStyle, marksDrawn }: InspectorProps) {
  const t = useT()
  const metrics = state.sceneModel.metrics
  const tabs: { value: InspectorTab; label: string }[] = [
    { value: 'operations', label: t('viewer.inspector.tabs.operations') }, { value: 'package', label: t('viewer.inspector.tabs.package') },
    { value: 'display', label: t('viewer.inspector.tabs.display') }, { value: 'packages', label: t('viewer.inspector.tabs.packages') },
    ...(metrics ? [{ value: 'metrics' as const, label: t('viewer.plan.metricsTab') }] : []),
  ]
  const editBlocker = onEdit ? (p: ScenePlacement) => { onClose(); state.select(p.id); onEdit() } : undefined
  return <InspectorShell open={tab !== null} onClose={onClose}>
    <GlassSegmented ariaLabel={t('viewer.inspector.tabsLabel')} options={tabs} value={tab} onChange={onTab}
      className={cn('mx-3 shrink-0', metrics ? 'grid grid-cols-3 xl:flex' : 'grid grid-cols-4')} itemClassName="px-1.5" />
    <div className="mt-2 min-h-0 flex-1 overflow-y-auto" aria-label={t('viewer.inspector.contentLabel')}>
      {tab === 'operations' ? <OperationsPanel state={state} operations={operations} onSelect={(p) => { onSelect(p); onClose() }} onEdit={editBlocker} /> : null}
      {tab === 'package' ? <>
        <label className={cn('mx-4 mt-2 mb-1 flex flex-col gap-2 text-body-lg xl:text-small', MUTED)}>{t('viewer.inspector.selectPackage')}
          <select aria-label={t('viewer.inspector.selectPackage')} value={state.selectedId ?? ''} onChange={(e) => state.select(e.target.value || null)}
            className={cn(DARK_FIELD, 'font-mono')}>
            <option value="">{t('viewer.inspector.selectPackage')}</option>{state.placements.map((p) => <option key={p.id} value={p.id}>{t('common.packageAtStop', { id: p.id, stop: p.stop })}</option>)}
          </select>
        </label>
        <SelectedPackagePanel placement={state.selected} placements={state.placements} totalSteps={state.totalSteps}
          orientationRules={state.selected ? state.sceneModel.orientationRulesById.get(state.selected.id) : undefined}
          stops={state.sceneModel.stops} loose={state.planMetrics.looseById} tripId={tripId} issues={issues} onClose={() => state.select(null)}
          onEdit={onEdit ? () => { onClose(); onEdit() } : undefined} pin={pin} onFocus={() => { onClose(); onFocus() }} />
      </> : null}
      {tab === 'display' ? <div className="flex flex-col gap-3 p-4 text-body-lg xl:text-body">
        <h2 className="font-display font-[650] text-sky-text">{t('viewer.inspector.layers')}</h2>
        <Button variant="glass" aria-pressed={operations.showMass} onClick={() => operations.setShowMass(!operations.showMass)} className={cn('h-14 xl:h-9', GLASS_PRESSED)}>
          {t(operations.showMass ? 'viewer.inspector.hideMass' : 'viewer.inspector.showMass')}</Button>
        <Button variant="glass" aria-pressed={operations.showDock} onClick={() => operations.setShowDock(!operations.showDock)} className={cn('h-14 xl:h-9', GLASS_PRESSED)}>
          {t(operations.showDock ? 'viewer.inspector.hideDock' : 'viewer.inspector.showDock')}</Button>
        <GlassSegmented ariaLabel={t('viewer.inspector.colorMode')} options={COLOR_MODES.map((mode) => ({ value: mode, label: t(`viewer.colorModes.${mode}`) }))}
          value={state.colorMode} onChange={state.setColorMode} className="flex-col" itemClassName="xl:min-h-9" />
        <StopLegend stops={[...state.sceneModel.stops]} colorMode={state.colorMode} colorContext={colorContext} />
        <ObstacleLegend obstacles={state.sceneModel.vehicle.obstacles} />
        <CargoMarkLegend placements={state.placements} drawn={marksDrawn} />
        {/* Dưới 768 px hàng góc dưới phải không có thẻ xe (không đủ chỗ cạnh thanh kiện): xe của phương án đọc ở đây */}
        <VehicleSection vehicle={state.sceneModel.vehicle} bodyStyle={vehicleBodyStyle} className="md:hidden" />
        <SlicePanel sliceCm={state.sliceCm} maxCm={state.sceneModel.vehicle.innerLengthCm} onChange={state.setSliceCm} />
        <p className={MUTED}>{t('viewer.inspector.shortcuts')}</p>
      </div> : null}
      {tab === 'packages' ? <PackageListPanel unplaced={state.sceneModel.unplaced} pinned={state.placements.filter((p) => p.pinned)}
        placements={state.placements} vehicle={state.sceneModel.vehicle} selectedId={state.selectedId}
        onSelect={(id) => { state.select(id); onTab('package') }} stops={state.sceneModel.stops} issues={issues}
        loose={state.planMetrics.looseById} tripId={tripId} section={listSection} /> : null}
      {tab === 'metrics' && metrics ? <PlanMetricsPanel metrics={metrics} plan={state.planMetrics} /> : null}
    </div>
  </InspectorShell>
}
