import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { JUST_APPROVED } from './just-approved'
import { toast } from 'sonner'
import { dataErrorMessage, useT } from '@/lib/i18n'
import { backendPlacementIds } from '../backend-plan-scene'
import type { ViewerSceneModel } from '../scene-types'
import { useApproveBackendEditsMutation, useTogglePinMutation } from '../useBackendPlanQuery'
import type { LoadPlanViewerState } from '../useLoadPlanViewer'
import type { BackendPlanSource } from '../viewer-backend-api'
import { backendEditApproval, baselineErrorKeys } from './backend-edit-approval'

/**
 * Ghim kiện và duyệt bản chỉnh tay trên phương án của máy chủ. Ghim lưu thẳng vào phương án; "Duyệt bản chỉnh" gửi các kiện đã dời để máy
 * chủ kiểm lại và lưu một bản duyệt mới, rồi mở bản đó. `pin`, `edits` giữ tham chiếu khi không đổi: thẻ kiện và cụm nút bọc `memo`.
 */
export function useBackendPlanEdits({ tripCode, plan, model, state, editable, pinnable, pinBlocked, incompleteReason }: {
  tripCode: string
  plan: NonNullable<BackendPlanSource['plan']>
  model: ViewerSceneModel
  state: Pick<LoadPlanViewerState, 'placements' | 'draft'>
  editable: boolean
  pinnable: boolean
  /** Lý do nút Ghim mờ (chuyến còn Nháp); vắng là không mờ */
  pinBlocked: string | undefined
  incompleteReason: string | null
}) {
  const t = useT()
  const navigate = useNavigate()
  const { mutate: togglePin, isPending: pinPending } = useTogglePinMutation(tripCode, plan.id)
  const { mutate: approveEdits, isPending: editsPending } = useApproveBackendEditsMutation(plan.id)
  const placementIds = useMemo(() => backendPlacementIds(plan), [plan])
  // Lỗi có sẵn của phương án: tính lười, chỉ khi bản chỉnh đã dời / xoay kiện — chế độ Xem không dựng constraint engine nào
  const baseline = useMemo(() => { let keys: ReadonlySet<string> | undefined; return () => (keys ??= baselineErrorKeys(model)) }, [model])
  const editApproval = useMemo(() => editable ? backendEditApproval(model, state.placements, state.draft, placementIds, baseline) : null,
    [editable, model, state.placements, state.draft, placementIds, baseline])
  const pin = useMemo(() => pinnable || pinBlocked !== undefined ? {
    pending: pinPending,
    disabledReason: pinBlocked,
    onToggle: (placement: { id: string; pinned: boolean }) => {
      const placementId = placementIds.get(placement.id)
      if (!pinnable || placementId === undefined || pinPending) return
      togglePin({ placementId, pinned: !placement.pinned }, { onError: (error) => toast.error(dataErrorMessage(error, t)) })
    },
  } : undefined, [pinnable, pinBlocked, pinPending, placementIds, togglePin, t])

  const edits = useMemo(() => editApproval?.hasEdits ? {
    // Dời kiện không làm phương án đủ kiện: bản chỉnh của phương án thiếu kiện cũng bị chặn (`PLAN_INCOMPLETE`)
    blockedReason: incompleteReason ?? (editApproval.errors.length > 0 ? t('serverPlans.planner.editsBlocked', { count: editApproval.errors.length }) : null),
    pending: editsPending,
    onConfirm: (done: () => void) => {
      approveEdits({ edits: editApproval.edits, pinnedPlacementIds: editApproval.pinnedPlacementIds }, {
        onSuccess: (approved) => {
          done()
          toast.success(t('serverPlans.planner.approvedEdits'))
          void navigate(`/chuyen/${encodeURIComponent(tripCode)}/phuong-an?revision=${encodeURIComponent(approved.id)}`, { replace: true, state: JUST_APPROVED })
        },
        onError: (error) => toast.error(dataErrorMessage(error, t)),
      })
    },
  } : undefined, [editApproval, incompleteReason, editsPending, approveEdits, t, navigate, tripCode])
  return { editApproval, pin, edits }
}
