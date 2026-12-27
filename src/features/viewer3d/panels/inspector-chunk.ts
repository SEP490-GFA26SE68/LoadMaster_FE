import { chunkLoader } from '@/lib/chunk-loader'

/** Gói riêng: các panel chỉ hiện khi mở hộp "Chi tiết / Hiển thị" không nằm trong gói đầu của Planner. Tải sẵn lúc rảnh (`useInspectorTab`). */
export const inspectorChunk = chunkLoader(() => import('./InspectorDialog'))
