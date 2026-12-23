import type { useManualEditor } from '../editor/useManualEditor'
import type { OperationsState } from '../operations/useOperations'
import type { LoadPlanViewerState } from '../useLoadPlanViewer'
import { useDrive } from './useDrive'

/** "Chạy giả định" của một phiên Planner, kho mẫu hay máy chủ. Mở là dừng mọi thứ đang tranh khung 3D: lượt phát, xoay một vòng, tập trung kiện, hộp thông tin. */
export function usePlannerDrive({ state, operations, editor, still, closeInspector }: {
  state: LoadPlanViewerState; operations: OperationsState; editor: ReturnType<typeof useManualEditor>; still: boolean; closeInspector: () => void
}) {
  return useDrive({
    model: state.sceneModel, placements: state.placements, still,
    onOpen: () => {
      closeInspector()
      if (operations.playing) operations.togglePlaying()
      state.stopSpin()
      editor.resetFocus()
      operations.pauseFollow()
    },
  })
}
