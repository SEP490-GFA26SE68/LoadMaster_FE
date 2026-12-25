import { chunkLoader } from '@/lib/chunk-loader'

/** Giao diện và tay kéo của chế độ Chỉnh sửa (`editor-kit.ts`). */
export type EditorKit = typeof import('./editor-kit')

/** Gói riêng: mở Planner để xem không tải mã chỉnh tay. Tải sẵn lúc rảnh khi phương án chỉnh được (`useEditEntry`). */
export const editorChunk = chunkLoader(() => import('./editor-kit'))
