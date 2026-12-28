import { lazy, Suspense } from 'react'
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router'
import { Spinner } from '@/components/ui/Spinner'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { useT } from '@/lib/i18n'
import { NotFoundPage } from './NotFoundPage'
import { Providers } from './providers'
import { adminRoutes } from './routes/admin-routes'
import { loadAppShell } from './routes/app-shell-chunk'
import { fullscreenRoutes } from './routes/fullscreen-routes'
import { goodsRoutes } from './routes/goods-routes'
import { planningRoutes } from './routes/planning-routes'
import { docsRoutes, publicRoutes } from './routes/public-routes'
import { RouteOutlet } from './routes/RouteOutlet'

const AppShell = lazy(() => loadAppShell().then((m) => ({ default: m.AppShell })))

/** Chờ chunk của khung ứng dụng: cùng vòng quay với lúc chờ chunk của màn, phủ cả khung nhìn. */
function ShellFallback() {
  const t = useT()
  return (
    <div className="flex h-dvh items-center justify-center bg-app" role="status" aria-label={t('common.loadingScreen')}>
      <Spinner />
    </div>
  )
}

/**
 * Bảng route của ứng dụng, ghép từ các nhóm ở `routes/`. Mỗi màn là một chunk riêng (`lazy` trong file của nhóm): dispatcher không tải
 * code tài xế, tablet kho không tải recharts của dashboard, và Three.js chỉ nằm trong màn 3D. Test dựng lại bằng
 * `createMemoryRouter(routes)` để kiểm `handle` (tiêu đề tab).
 */
export const routes: RouteObject[] = [
  {
    errorElement: <NotFoundPage />,
    children: [
      ...publicRoutes,
      {
        element: <RequireAuth />,
        children: [
          // Khung ứng dụng chung, bao gồm mọi màn nhân viên kho.
          {
            element: (
              <Suspense fallback={<ShellFallback />}>
                <AppShell />
              </Suspense>
            ),
            children: [{ element: <RouteOutlet />, children: [...planningRoutes, ...adminRoutes, ...goodsRoutes] }],
          },
          { element: <RouteOutlet />, children: fullscreenRoutes },
        ],
      },
      ...docsRoutes,

      // Màn 404 và màn lỗi của router tự đặt tiêu đề tab (`useDocumentTitle`): không nằm dưới `RouteOutlet`.
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

const router = createBrowserRouter(routes)

export function App() {
  return (
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  )
}
