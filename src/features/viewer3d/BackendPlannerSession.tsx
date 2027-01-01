import { SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/Button'
import { useCan } from '@/features/auth/useCan'
import { PlannerAssistant } from '@/features/marketing/assistant/PlannerAssistant'
import { isIncompletePlan } from '@/features/trips/run-plan-cards'
import { useT } from '@/lib/i18n'
import type { TripStatus } from '@/types/trip'
import type { PlannerLock } from './approval/planner-access'
import { useBackendPlanEdits } from './approval/useBackendPlanEdits'
import { useApprovedHere, useJustApproved } from './approval/just-approved'
import { backendPlanScene, planShownOn, unknownStopCodes } from './backend-plan-scene'
import { BackendPlannerActions } from './BackendPlannerActions'
import { createColorContext } from './colors'
import { createPerfStore, DebugOverlay } from './DebugOverlay'
import { useDialogOpener } from './dialog-opener'
import { DriveDock, DriveOverlay } from './drive/DriveSlots'
import type { DriveRouteSource } from './drive/useDriveRouteQuery'
import { usePlannerDrive } from './drive/usePlannerDrive'
import { EditorGestureSlot, EditorPanelSlot, EditorToolbarSlot } from './editor/EditorSlots'
import { usePreloadEditor } from './editor/useEditorMode'
import { useManualEditor } from './editor/useManualEditor'
import { SceneHud } from './operations/SceneHud'
import { useOperations } from './operations/useOperations'
import { usePlannerAssistant } from './usePlannerAssistant'
import { PlannerLockNotice } from './PlannerLockNotice'
import { PlannerNoticeBar, PlannerNoticeLink } from './PlannerNoticeBar'
import { ChangeVehicleHost } from './PlannerDialogHosts'
import { PlannerSimulationControls } from './PlannerSimulationControls'
import { SceneInspector } from './panels/SceneInspector'
import { useInspectorTab } from './panels/useInspectorTab'
import { WorkspaceToolbar } from './panels/WorkspaceToolbar'
import { PlannerTimeline } from './PlannerTimeline'
import { useBackendPlanQuery } from './useBackendPlanQuery'
import { useLoadPlanViewer } from './useLoadPlanViewer'
import { usePerformanceFlags } from './usePerformanceFlags'
import { useHudInsets } from './useHudInsets'
import { usePlannerSessionControls } from './usePlannerSessionControls'
import { PlannerShell } from './PlannerShell'
import { PlannerViewer } from './PlannerViewer'
import type { BackendPlanSource } from './viewer-backend-api'
import { ViewerHeader } from './ViewerHeader'
import { debugQualityTier } from './viewer-options'
import { ViewerSkeleton } from './ViewerSkeleton'

/** Trạng thái chuyến của máy chủ → lý do khoá của Planner. Nháp và Đã lập kế hoạch còn lập kế hoạch: không khoá theo pha. */
const STATUS_LOCK: Readonly<Record<TripStatus, PlannerLock | null>> = {
  DRAFT: null, PLANNED: null, LOADING: 'loading', IN_TRANSIT: 'delivering', DELIVERED: 'completed', CANCELLED: 'cancelled',
}
/** Danh sách lỗi rỗng dùng chung: thẻ kiện (memo) không vẽ lại chỉ vì một mảng rỗng mới */
const NO_ISSUES: readonly never[] = []

/** Planner khi nhóm `trips` nối backend: phương án `?revision=<mã phương án>`, không có thì phương án đã duyệt, không nữa thì mới nhất. */
export function BackendResultSession() {
  const { tripId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const t = useT()
  const query = useBackendPlanQuery(tripId, searchParams.get('revision') ?? undefined)
  if (query.isPending) return <div className="relative h-dvh bg-canvas-1"><ViewerSkeleton packageCount={0} stopCount={0} /></div>
  const plan = query.data?.plan
  if (!query.data || !plan) {
    return (
      <div className="flex h-dvh flex-col bg-bg p-8">
        <EmptyState
          mascot={query.isError ? 'error' : 'empty'}
          title={query.isError ? t('viewer.plan.loadErrorTitle') : t('serverPlans.planner.emptyTitle')}
          description={query.isError ? t('viewer.plan.loadErrorDescription', { tripId }) : t('serverPlans.planner.emptyDescription')}
          action={<Button variant={query.isError ? 'secondary' : 'primary'} asChild>
            <Link to={query.isError ? '/chuyen' : `/chuyen/${encodeURIComponent(tripId)}/toi-uu`}>{query.isError ? t('common.backToTrips') : t('viewer.plan.toSetup')}</Link>
          </Button>}
        />
      </div>
    )
  }
  // Kiện không gắn được điểm giao của chuyến: lỗi dữ liệu của máy chủ — nói rõ thay vì vẽ (màu, vùng, thứ tự dỡ đều theo điểm giao)
  const unknownStops = unknownStopCodes(plan, query.data.stops)
  if (unknownStops.length > 0) {
    // Huỷ chuyến gỡ kiện khỏi mọi điểm giao và chuyến không tối ưu lại được: không phải lỗi dữ liệu, chỉ có lối về chuyến
    const cancelled = query.data.status === 'CANCELLED'
    const tripPath = `/chuyen/${encodeURIComponent(tripId)}`
    return (
      <div className="flex h-dvh flex-col bg-bg p-8">
        <EmptyState mascot={cancelled ? 'empty' : 'error'} title={cancelled ? t('plannerRecovery.cancelledTrip.title') : t('plannerRecovery.unknownStops.title')}
          description={cancelled
            ? t('plannerRecovery.cancelledTrip.description')
            : t('plannerRecovery.unknownStops.description', { count: unknownStops.length, codes: unknownStops.slice(0, 5).join(', ') })}
          action={<Button variant="primary" asChild>
            <Link to={cancelled ? tripPath : `${tripPath}/toi-uu`}>{cancelled ? t('plannerRecovery.crash.backToTrip') : t('viewer.plan.toSetup')}</Link>
          </Button>}
        />
      </div>
    )
  }
  // Phương án khác là phiên mới (bản chỉnh tay, lịch sử hoàn tác gắn với snapshot — như `LoadedResult` của kho mẫu) nên giữ `key`;
  // đọc lại cùng phương án (đổi xe, ghim) giữ nguyên `plan.id`, khung 3D không dựng lại
  return <BackendPlannerSession key={plan.id} tripCode={tripId} source={{ ...query.data, plan }} />
}

/**
 * Một phiên Planner trên phương án của máy chủ: xem, mô phỏng xếp / dỡ, inspector, timeline và Duyệt (`POST /api/load-plans/{id}/approve`).
 * Chuyến Đã lập kế hoạch: điều phối viên (`plans.approve`) ghim / bỏ ghim kiện đang chọn ngay ở thẻ kiện — ghim lưu thẳng vào phương án
 * ở máy chủ, không qua Duyệt —, chỉnh tay (dời và xoay kiện; hướng xoay được là `allowedRotations` máy chủ trả theo loại kiện) rồi "Duyệt bản
 * chỉnh" (`POST /api/load-plans/{id}/approve-edits`: máy chủ kiểm lại và lưu một bản duyệt mới đánh dấu chỉnh tay), "Chạy lại giữ ghim"
 * (`optimization.run`) và "Đổi xe" (`trips.edit`) ở góc dưới phải khung 3D. Chuyến còn Nháp thì ghim và chạy lại mờ kèm lý do (máy chủ
 * từ chối `TRIP_LOCKED`); pha vận hành khoá cả Planner. Phương án lỗi thời (máy chủ `stale`: đổi xe, đổi kiện của chuyến) có thanh cảnh báo,
 * không chỉnh tay, không Duyệt. Phương án còn kiện chưa xếp có thanh cảnh báo kèm lý do và không Duyệt được (`PLAN_INCOMPLETE`). Kết quả của máy chủ không mang MOCK RESULT. Quản lý công ty xem chỉ đọc (thiếu `plans.approve`). Phím tắt
 * như Planner của kho mẫu. Nhóm `assistant` nối máy chủ: nút "Trợ lý AI" ở góc dưới phải khung 3D, câu trả lời điều khiển được khung 3D
 * (`usePlannerAssistant`). "Chạy giả định" (`usePlannerDrive`) thay hàng góc, hộp thông tin và thanh phát bằng thanh chạy. Như phiên kho mẫu, phần không đổi theo bước phát lại và lần chọn kiện nhận props giữ tham chiếu (`memo`).
 */
function BackendPlannerSession({ tripCode, source }: { tripCode: string; source: BackendPlanSource & { plan: NonNullable<BackendPlanSource['plan']> } }) {
  const [searchParams] = useSearchParams()
  const showPerf = searchParams.has('debug')
  const t = useT()
  const can = useCan()
  const navigate = useNavigate()
  // Query giữ nguyên tham chiếu khi dữ liệu đọc lại không đổi (structural sharing): scene chỉ dựng lại khi máy chủ trả khác đi
  const { plan, planVehicle, stops, vehicleBodyStyle } = source
  // Phương án tính cho xe trước khi đổi xe: máy chủ biết xe đó thì vẽ trong chính xe đó; không biết thì không đặt kiện nào vào thùng xe
  // hiện tại khi chúng không vừa (`planShownOn`)
  const vehicle = planVehicle ?? source.vehicle
  const shown = useMemo(() => (planVehicle ? { plan, otherVehicle: false } : planShownOn(plan, vehicle)), [plan, planVehicle, vehicle])
  const model = useMemo(() => backendPlanScene({ tripCode, plan: shown.plan, vehicle, stops }), [tripCode, shown, vehicle, stops])
  const staleDetail = planVehicle
    ? t('plannerRecovery.planVehicle', { vehicle: planVehicle.name })
    : shown.otherVehicle ? t('plannerRecovery.otherVehicle') : t('viewer.plan.staleApprove')
  const flags = usePerformanceFlags(debugQualityTier(searchParams))
  const justApproved = useJustApproved()
  const state = useLoadPlanViewer(model, { initialSelectedId: model.placements[0]?.id, justApproved })
  useApprovedHere(plan.approved, state.showApproved)
  const editor = useManualEditor(state)
  const operations = useOperations(state)
  const { tab: inspectorTab, open: setInspectorTab, close: handleCloseInspector } = useInspectorTab(!state.awaitingScene)
  const { mode: drive, start: driveStart, close: exitDrive } = usePlannerDrive({ state, operations, editor, still: flags.reducedMotion, closeInspector: handleCloseInspector })
  const driving = drive.run !== null
  const driveSource = useMemo<DriveRouteSource>(() => ({ kind: 'server', tripId: source.tripId, stops }), [source.tripId, stops])
  const [stageRef, frameInsets] = useHudInsets(drive.hud ?? (editor.mode === 'view' ? 'planner' : 'none'), inspectorTab !== null)
  const { handleModeChange, handleResetFocus, handleFocus, handleSelect, simulation, spin } =
    usePlannerSessionControls(state, operations, editor, { stops: model.stops, reducedMotion: flags.reducedMotion, driving })
  const colorContext = useMemo(() => createColorContext(model), [model])
  const perfStore = useMemo(() => createPerfStore(), [])

  const stale = plan.stale
  const incomplete = isIncompletePlan(plan)
  const incompleteReason = incomplete ? t('serverPlans.planner.incompleteReason', { count: plan.unplaced.length }) : null
  const phaseLock = STATUS_LOCK[source.status]
  const lock: PlannerLock | null = phaseLock ?? (can('plans.approve') ? null : 'readOnly')
  const approve = lock !== null ? null : source.status === 'DRAFT' ? 'draft' : stale ? 'stale' : incomplete ? 'incomplete' : 'ready'
  // Ghim và chạy lại chỉ khi chuyến Đã lập kế hoạch (máy chủ: `TRIP_LOCKED`): Nháp thì nút mờ kèm lý do, pha vận hành đã khoá cả Planner
  const pinnable = lock === null && source.status === 'PLANNED'
  const pinBlocked = lock === null && source.status === 'DRAFT' ? t('serverPlans.planner.pinDraftReason') : undefined
  const canRerun = (pinnable || pinBlocked !== undefined) && can('optimization.run')
  // Chạy lại giữ ghim là một lần chạy ba phương án (tính một lần chạy) ở Thiết lập tối ưu, giữ ghim của phương án đang xem
  const keepPinsPath = `/chuyen/${encodeURIComponent(tripCode)}/toi-uu?giu-ghim=${encodeURIComponent(plan.id)}`
  // Chỉnh tay và Duyệt bản chỉnh: chuyến Đã lập kế hoạch, phương án chưa lỗi thời (máy chủ: `PLAN_TRIP_NOT_PLANNED`, `PLAN_STALE`)
  const editable = pinnable && !stale
  // Hộp thông tin không modal nên "Chỉnh sửa" bấm được lúc nó đang mở: đóng hộp để về chế độ Xem nó không tự hiện lại
  const handleEdit = useMemo(() => editable ? () => { handleCloseInspector(); handleModeChange('edit') } : undefined, [editable, handleCloseInspector, handleModeChange])
  usePreloadEditor(editable && !state.awaitingScene)
  const canChangeVehicle = phaseLock === null && source.status === 'PLANNED' && can('trips.edit')
  // State mở của hộp Đổi xe nằm ở chính hộp thoại: mở / đóng không vẽ lại phiên và khung 3D
  const vehicleDialog = useDialogOpener()
  const { editApproval, pin, edits } = useBackendPlanEdits({ tripCode, plan, model, state, editable, pinnable, pinBlocked, incompleteReason })

  const editing = editor.mode === 'edit'
  usePlannerAssistant({ tripCode, planId: plan.id, state, operations, editing, driving, hasEdits: editApproval?.hasEdits ?? false, onOpenPackages: () => setInspectorTab('packages') })
  const poseEdits = (editApproval?.edits.length ?? 0) > 0
  const rerunTo = stale && can('optimization.run') && phaseLock === null ? `/chuyen/${encodeURIComponent(tripCode)}/toi-uu` : undefined
  const handleRerunPinned = useMemo(() => canRerun ? () => void navigate(keepPinsPath) : undefined, [canRerun, navigate, keepPinsPath])
  // Phần tử truyền làm prop cho phần bọc `memo` (thanh trên, HUD) giữ nguyên qua bước phát lại
  const controls = useMemo(() => editing || driving ? undefined : <PlannerSimulationControls {...simulation} />, [editing, driving, simulation])
  const actions = useMemo(() => <BackendPlannerActions tripCode={tripCode} plan={plan} approve={approve} edits={edits} justApproved={justApproved} />, [tripCode, plan, approve, edits, justApproved])
  const assistant = useMemo(() => <PlannerAssistant />, [])
  const debugOverlay = useMemo(() => showPerf ? <DebugOverlay store={perfStore} /> : null, [showPerf, perfStore])
  const approved = plan.approved
  const unfitDetail = plan.unfit
    ? [t(`planMetrics.unfit.kinds.${plan.unfit.kind}`), ...plan.unfit.reasons.map(({ code }) => t(`planMetrics.unfit.reasons.${code}`))].join(' ') : undefined
  const notices = useMemo(() => (
    <div className="flex flex-none flex-col items-start gap-2 px-2 pt-2 empty:hidden xl:px-3.5 xl:pt-2.5">
      <PlannerLockNotice lock={lock} />
      {stale ? (
        <PlannerNoticeBar role="alert" data-planner-stale tone="warning" icon={TriangleAlert} title={t('viewer.plan.staleBanner')}
          detail={staleDetail}
          action={rerunTo ? <PlannerNoticeLink tone="warning" to={rerunTo} icon={SlidersHorizontal}>{t('viewer.plan.rerun')}</PlannerNoticeLink> : null} />
      ) : null}
      {approve === 'draft' && !approved ? (
        <PlannerNoticeBar role="status" tone="warning" icon={TriangleAlert} title={t('serverPlans.planner.draftReason')} />
      ) : null}
      {incompleteReason ? (
        <PlannerNoticeBar role="status" data-planner-incomplete tone="warning" icon={TriangleAlert} title={incompleteReason} detail={unfitDetail} />
      ) : null}
    </div>
  ), [lock, stale, staleDetail, rerunTo, approve, approved, incompleteReason, unfitDetail, t])
  return (
    <PlannerShell>
      <ViewerHeader tripId={tripCode} title={source.tripName} revisionId={model.revision?.id ?? null} stale={stale} metrics={model.metrics}
        placedCount={model.placements.length} totalCount={model.placements.length + model.unplaced.length} isMockResult={false}
        manuallyEdited={!poseEdits && plan.manuallyEdited} candidateLabel={plan.manuallyEdited ? undefined : plan.label ?? undefined}
        controls={controls}>
        {actions}
      </ViewerHeader>
      {notices}
      {editing ? <EditorToolbarSlot state={state} editor={editor} onModeChange={handleModeChange} /> : driving ? null : <WorkspaceToolbar {...simulation} onEdit={handleEdit} />}
      <div className={`relative flex min-h-0 flex-1 ${editing ? 'flex-col xl:flex-row' : ''}`}>
        <div ref={stageRef} data-planner-stage className="relative min-h-48 min-w-0 flex-1 overflow-hidden bg-canvas-1">
          <PlannerViewer state={state} flags={flags} editor={editor} operations={operations} onPerfSample={showPerf ? perfStore.publish : undefined}
            vehicleBodyStyle={vehicleBodyStyle} frameInsets={frameInsets} drive={drive} />
          <DriveOverlay drive={drive} source={driveSource} estimated stale={stale} />
          {editing || driving ? null : <SceneHud state={state} operations={operations} onInspect={setInspectorTab} inspecting={inspectorTab !== null}
            onChangeVehicle={canChangeVehicle ? vehicleDialog.open : undefined}
            onRerunPinned={handleRerunPinned} rerunBlockedReason={pinBlocked}
            onResetFocus={handleResetFocus} onFocus={handleFocus} onEdit={handleEdit} spin={spin} drive={driveStart} assistant={assistant} vehicleBodyStyle={vehicleBodyStyle} />}
          {debugOverlay}
          {editing ? <EditorGestureSlot placement={state.selected} editor={editor} /> : null}
        </div>
        {editing ? <EditorPanelSlot state={state} editor={editor} /> : driving ? null : (
          <SceneInspector state={state} operations={operations} tripId={tripCode} colorContext={colorContext} issues={editApproval?.errors ?? NO_ISSUES} pin={pin}
            onEdit={handleEdit} onFocus={editor.focusSelected} onSelect={handleSelect}
            tab={inspectorTab} onTab={setInspectorTab} onClose={handleCloseInspector} listSection={state.leftTab} vehicleBodyStyle={vehicleBodyStyle} marksDrawn={flags.decoration} />
        )}
      </div>
      {editing ? null : driving ? <DriveDock drive={drive} onExit={exitDrive} estimated /> : <PlannerTimeline state={state} operations={operations} />}
      {canChangeVehicle ? <ChangeVehicleHost opener={vehicleDialog} tripId={tripCode} /> : null}
    </PlannerShell>
  )
}
