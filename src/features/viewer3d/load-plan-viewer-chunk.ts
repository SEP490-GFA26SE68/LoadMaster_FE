import { chunkLoader } from '@/lib/chunk-loader'

/** Chunk nặng nhất của app (Three.js): tải một lần, hai loại phiên Planner dùng chung. */
export const loadPlanViewerChunk = chunkLoader(() => import('./LoadPlanViewer').then((module) => module.LoadPlanViewer))

/** Tải trước, không báo lỗi. Trình duyệt không có WebGL thì không tải. */
export function preloadLoadPlanViewer(): void {
  if (typeof WebGLRenderingContext === 'undefined') return
  loadPlanViewerChunk.preload()
}
