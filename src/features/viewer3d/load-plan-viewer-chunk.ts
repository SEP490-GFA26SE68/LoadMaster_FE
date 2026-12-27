type ViewerModule = { default: typeof import('./LoadPlanViewer').LoadPlanViewer }

let pending: Promise<ViewerModule> | null = null

/** Chunk nặng nhất của app (Three.js): tải một lần, hai loại phiên Planner dùng chung. Tải hỏng thì lần sau tải lại. */
export function loadLoadPlanViewer(): Promise<ViewerModule> {
  pending ??= import('./LoadPlanViewer').then(
    (module) => ({ default: module.LoadPlanViewer }),
    (error: unknown) => {
      pending = null
      throw error
    },
  )
  return pending
}

/** Tải trước, không báo lỗi: hỏng ở đây thì khung 3D tải lại và tự báo. Trình duyệt không có WebGL thì không tải. */
export function preloadLoadPlanViewer(): void {
  if (typeof WebGLRenderingContext === 'undefined') return
  loadLoadPlanViewer().catch(() => undefined)
}
