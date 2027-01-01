import type { LoadPlanViewerState } from '../useLoadPlanViewer'
import { editorChunk } from './editor-chunk'
import type { ManualEditor } from './useManualEditor'

/** Phần trong cảnh 3D của chế độ Chỉnh sửa: camera lùi khỏi kiện, lưới sàn và kiện đang kéo. */
export function EditorSceneSlot({ state, editor }: { state: LoadPlanViewerState; editor: ManualEditor }) {
  const kit = editorChunk.ready()
  if (!kit) return null
  const { EditorCameraSettle, EditorFloorGrid, EditorProxy } = kit
  return <>
    <EditorCameraSettle />
    <EditorFloorGrid vehicle={state.sceneModel.vehicle} />
    {state.selected ? <EditorProxy key={`${state.selected.id}:${editor.plane}`} placement={state.selected} state={state} editor={editor} /> : null}
  </>
}
