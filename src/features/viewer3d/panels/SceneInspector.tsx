import { useCallback } from 'react'
import type { ConstraintIssue } from '@/domain/constraints'
import type { ScenePlacement } from '@/features/viewer3d/scene-input'
import { cn } from '@/lib/utils'
import type { VehicleBodyStyle } from '@/types/vehicle-body-style'
import type { ColorContext } from '../colors'
import { MassCard } from '../operations/GravityCards'
import { UnloadingPanel } from '../operations/UnloadingPanel'
import type { OperationsState } from '../operations/useOperations'
import type { LeftTab, LoadPlanViewerState } from '../useLoadPlanViewer'
import { inspectorChunk } from './inspector-chunk'
import { DARK_SCOPE, GLASS_PANEL } from './scene-ui'
import { SelectedPackagePanel, type PinAction } from './SelectedPackagePanel'
import type { InspectorTab } from './WorkspaceToolbar'

export type InspectorProps = {
  state: LoadPlanViewerState; operations: OperationsState; tripId: string; colorContext: ColorContext
  /** Lỗi và cảnh báo ràng buộc của phương án đang xem (gồm chỉnh tay), LM-049 */
  issues: readonly ConstraintIssue[]
  /** Vắng khi người xem không được chỉnh phương án (D-41) hoặc chuyến đã khoá: ẩn nút Chỉnh sửa. */
  onEdit?: () => void; onFocus: () => void; onSelect: (p: ScenePlacement) => void
  /** Ghim / bỏ ghim kiện đang chọn ở chế độ Xem (Planner bản máy chủ); vắng thì thẻ kiện không có nút ghim. */
  pin?: PinAction
  tab: InspectorTab | null; onTab: (tab: InspectorTab) => void; onClose: () => void
  /** Khối của tab Danh sách cần cuộn tới (trợ lý của Planner bản máy chủ, `openTab`); vắng thì danh sách mở ở đầu. */
  listSection?: LeftTab
  /** Kiểu thân xe của loại đang gắn với xe: dòng "Kiểu thân xe" của mục xe dưới 768 px; vắng là dáng tự chọn. */
  vehicleBodyStyle?: VehicleBodyStyle
  /** Khung 3D có vẽ dấu lên kiện không (`decoration` của bậc hình): bậc nhẹ không vẽ nên chú giải chỉ nói xem ở đâu. */
  marksDrawn: boolean
}

/**
 * Lớp thông tin của Planner ở chế độ Xem. Khi hộp thông tin đóng: cột nổi bên phải khung 3D — tâm khối lượng hàng (nếu bật), rồi
 * thẻ kiện đang chọn (xếp hàng) hoặc panel thứ tự dỡ + kiện chắn lối dỡ (dỡ hàng); thẻ và panel chỉ từ 1.280 px, hẹp hơn dùng thanh
 * kiện gọn và hộp thông tin. Hộp thông tin (V2.3 Planner3DThongTin) đứng đúng chỗ cột đó; vỏ, con trỏ và cách đóng ở `InspectorShell`.
 */
export function SceneInspector(props: InspectorProps) {
  // `useInspectorTab` chỉ mở tab khi gói đã về, nên lúc `tab` khác `null` hộp luôn có
  const kit = inspectorChunk.ready()
  return <>
    {props.tab === null ? <FloatingColumn {...props} /> : null}
    {kit ? <kit.InspectorDialog {...props} /> : null}
  </>
}

function FloatingColumn({ state, operations, tripId, issues, onEdit, pin, onFocus, onSelect, onTab }: InspectorProps) {
  const selected = state.selected
  const editBlocker = onEdit ? (p: ScenePlacement) => { state.select(p.id); onEdit() } : undefined
  // Tham chiếu giữ nguyên qua bước phát lại: thẻ kiện (memo) không vẽ lại khi kiện đang chọn không đổi
  const handlePick = useCallback(() => onTab('package'), [onTab])
  return <div data-scene-inspector className={cn('pointer-events-none absolute top-3 right-3 bottom-16 z-10 hidden w-83 flex-col gap-3 xl:flex', DARK_SCOPE)}>
    <MassCard cargo={operations.cargo} showMass={operations.showMass} vehicle={state.sceneModel.vehicle} />
    {operations.kind === 'loading' ? (
      <SelectedPackagePanel className={cn('pointer-events-auto', GLASS_PANEL)} placement={selected} placements={state.placements}
        totalSteps={state.totalSteps} stops={state.sceneModel.stops} loose={state.planMetrics.looseById} tripId={tripId} issues={issues}
        orientationRules={selected ? state.sceneModel.orientationRulesById.get(selected.id) : undefined}
        onPick={handlePick} onEdit={onEdit} pin={pin} onFocus={onFocus} />
    ) : (
      <div className="pointer-events-auto flex min-h-0"><UnloadingPanel state={state} operations={operations} onSelect={onSelect} onEdit={editBlocker} /></div>
    )}
  </div>
}
