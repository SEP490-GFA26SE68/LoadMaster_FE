import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { useT } from '@/lib/i18n'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { CameraPreset } from '@/features/viewer3d/viewer-types'
import type { ScenePlacement, ViewerSceneModel } from '@/features/viewer3d/scene-input'
import { deriveSceneSemantics } from './operations/scene-semantics'
import { previewSemantics } from './operations/preview-semantics'
import { SceneCanvas } from './scene/SceneCanvas'
import { placementById } from './placement-index'
import { usePerformanceFlags } from './usePerformanceFlags'
import { CAMERA_PRESETS, debugQualityTier } from './viewer-options'
import { createPerfStore, DebugOverlay } from './DebugOverlay'

/**
 * Warehouse uses the same scene/units/instances as Planner, without editor UI.
 * `model` là scene cm của revision đã duyệt (`adaptResult`, LM-060); bước theo `loadingOrder`.
 * `leftOutIds`: kiện hỏng lúc xếp, bị bỏ lại kho (FE-6-05) — không có trên xe dù đã qua bước của nó, nên vẽ như kiện đã gỡ (ẩn theo ID, không
 * tính trọng tâm), cùng cách khung 3D của tài xế bỏ kiện thiếu; không thêm mesh hay draw call.
 * `vehicleBodyStyle`: kiểu thân của loại đang gắn với xe (kho mẫu); vắng thì khung 3D tự chọn dáng theo kích thước.
 * `showVehicle`: vẽ đủ xe (cabin / mũi van, bánh, gầm, mặt đất) — chỉ bản nhúng cho app mobile bật; màn kho của web giữ mặc định tắt.
 */
export function PositionViewer({ model, current, leftOutIds, preview, vehicleBodyStyle, showVehicle = false }: {
  model: ViewerSceneModel
  current?: Pick<ScenePlacement, 'id' | 'step' | 'stop'> | undefined
  preview?: { executionActive?: boolean; selectedId: string | null; confirmedIds: ReadonlySet<string>; onSelect: (id: string | null) => void } | undefined
  leftOutIds?: ReadonlySet<string>
  vehicleBodyStyle?: VehicleBodyStyle
  showVehicle?: boolean
}) {
  const t = useT()
  const [preset, setPreset] = useState<CameraPreset>('goc-cheo')
  const [isolate, setIsolate] = useState(false)
  const [search] = useSearchParams()
  const flags = usePerformanceFlags(debugQualityTier(search), 'warehouse')
  const perf = useMemo(() => createPerfStore(), [])
  const selectedId = preview ? preview.selectedId : current?.id ?? null
  const semantics = useMemo(() => preview || !current
    ? previewSemantics(model.placements, selectedId, preview?.confirmedIds, isolate)
    : deriveSceneSemantics(model.placements, {
      kind: 'loading', step: current.step, isolateId: isolate ? current.id : null, unloadedIds: leftOutIds,
    }), [model, current, preview, selectedId, isolate, leftOutIds])
  const next = placementById(model.placements, semantics.nextId)
  return <div className="relative h-full min-h-80 overflow-hidden rounded-lg bg-canvas-1">
    <SceneCanvas experience="warehouse" model={model} placements={model.placements} flags={flags} preset={preset}
      selectedId={selectedId} onSelect={preview?.onSelect ?? (() => {})} step={preview || !current ? Math.max(0, ...model.placements.map((p) => p.step)) : current.step} semantics={semantics}
      decoration={showVehicle} xraySelection onPerfSample={search.has('debug') ? perf.publish : undefined} vehicleBodyStyle={vehicleBodyStyle} />
    {/* Panel và nút nổi trên khung 3D là bề mặt tối ĐẶC (V2.3 đợt 6, không kính — chưa đo ở thiết bị kho) */}
    <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-col gap-1 rounded-lg border border-border-dark bg-panel-dark p-3 text-body-lg text-bg">
      {preview || !current ? <span className="font-medium">{t(preview?.executionActive ? 'serverWarehouse.guide.executionGuide' : 'serverWarehouse.guide.readOnly')}</span> : <>
        <span className="font-medium">{t('viewer.position.current', { id: current.id, stop: current.stop })}</span>
        <span className="text-cyan-200">{next ? t('viewer.position.next', { id: next.id, stop: next.stop }) : t('viewer.position.last')}</span>
      </>}
    </div>
    <div className={preview || !current ? "pointer-events-none absolute inset-x-2 bottom-2 z-10 flex flex-col items-start gap-2" : "pointer-events-none absolute inset-x-2 bottom-2 flex flex-col items-center gap-2"}>
      <div className="pointer-events-auto flex max-w-full gap-2">
        <Button
          variant="skySolid"
          className="h-14 px-4 text-body-lg aria-pressed:border-cyan-300 aria-pressed:bg-cyan-300 aria-pressed:text-on-primary"
          disabled={selectedId === null}
          aria-pressed={isolate}
          onClick={() => setIsolate(!isolate)}
        >
          {isolate ? t('viewer.position.showSurroundings') : t('viewer.position.isolate')}
        </Button>
        {/* Giữ `<select>` gốc: màn kho cảm ứng chọn bằng bộ chọn của hệ điều hành, và các kịch bản E2E chọn góc nhìn bằng `selectOption` */}
        <select aria-label={t('viewer.position.camera')} value={preset} onChange={(e) => setPreset(e.target.value as CameraPreset)}
          className="h-14 min-w-0 rounded-md border border-sky-solid-border bg-sky-solid px-3 text-body-lg font-semibold text-sky-text scheme-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300">
          {CAMERA_PRESETS.filter((p) => p !== 'truoc' && p !== 'gam-xe').map((p) => <option key={p} value={p}>{t(`viewer.camera.${p}`)}</option>)}
        </select>
      </div>
      <span className="rounded-lg border border-border-dark bg-panel-dark px-3 py-1.5 text-center text-body-lg text-glass-dark-text">{t(preview || !current ? 'serverWarehouse.guide.previewLegend' : 'viewer.position.legend')}</span>
    </div>
    {search.has('debug') ? <DebugOverlay store={perf} className="bottom-28" /> : null}
  </div>
}
