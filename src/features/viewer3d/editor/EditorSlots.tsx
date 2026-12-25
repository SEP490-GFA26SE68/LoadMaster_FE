import type { ScenePlacement } from '../scene-types'
import type { LoadPlanViewerState } from '../useLoadPlanViewer'
import { editorChunk } from './editor-chunk'
import type { ManualEditor } from './useManualEditor'

type Slot = { state: LoadPlanViewerState; editor: ManualEditor }

/** Chỗ của ba phần giao diện Chỉnh sửa trong phiên Planner. Chế độ chỉ đổi khi gói đã về (`useEditorMode`) nên lúc vẽ gói luôn có. */
export function EditorToolbarSlot({ state, editor, onModeChange }: Slot & { onModeChange: ManualEditor['setMode'] }) {
  const kit = editorChunk.ready()
  if (!kit) return null
  const { EditorToolbar } = kit
  return <EditorToolbar state={state} editor={editor} onModeChange={onModeChange} />
}

export function EditorPanelSlot({ state, editor }: Slot) {
  const kit = editorChunk.ready()
  if (!kit) return null
  const { EditorPanel } = kit
  return <EditorPanel state={state} editor={editor} />
}

export function EditorGestureSlot({ placement, editor }: { placement: ScenePlacement | undefined; editor: ManualEditor }) {
  const kit = editorChunk.ready()
  if (!kit || !placement) return null
  const { EditorGestureHud } = kit
  return <EditorGestureHud placement={placement} editor={editor} />
}
