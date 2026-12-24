import { chunkLoader } from '@/lib/chunk-loader'

/** Màn Planner. Gói của màn tự gọi tải khung 3D (`preloadLoadPlanViewer` ở đầu `ViewerPage`), nên tải trước màn là tải trước cả hai. */
export const viewerPageChunk = chunkLoader(() => import('./ViewerPage').then((module) => module.ViewerPage))
