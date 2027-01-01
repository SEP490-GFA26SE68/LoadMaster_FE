import { createElement, lazy } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import { StoreTripRoute } from '@/features/trips/StoreTripRoute'
import { viewerPageChunk } from '@/features/viewer3d/viewer-page-chunk'
import { useChunk } from '@/lib/useChunk'
import { ScreenFallback } from './RouteOutlet'
import { guarded, idParam, titled, withSearchId } from './route-entry'

const MyTripsPage = lazy(() => import('@/features/driver/MyTripsPage').then((m) => ({ default: m.MyTripsPage })))
const DriverStopPage = lazy(() => import('@/features/driver/DriverStopPage').then((m) => ({ default: m.DriverStopPage })))

/** Planner nạp bằng state (`useChunk`), không `lazy`: màn nặng nhất của app không đứng thêm nhịp 300 ms của `Suspense`. */
function PlannerScreen() {
  const ViewerPage = useChunk(viewerPageChunk)
  return ViewerPage ? createElement(ViewerPage) : <ScreenFallback />
}

/** Màn toàn màn hình, không thanh điều hướng (theo bản design): Planner và màn tài xế. */
export const fullscreenRoutes: RouteObject[] = [
  guarded('plans.view', [
    { path: '/chuyen/:tripId/phuong-an', element: <StoreTripRoute><PlannerScreen /></StoreTripRoute>, handle: titled((t, s) => t('titles.plan', idParam(s, 'tripId'))) },
  ]),
  // `/tai-xe` là "Chuyến của tôi"; `/tai-xe/diem-giao?chuyen=<mã>` là một chuyến; đường dẫn lạ về danh sách (LM-087).
  guarded('driver.operate', [
    { path: '/tai-xe', element: <MyTripsPage />, handle: titled((t) => t('titles.driverTrips')) },
    {
      path: '/tai-xe/diem-giao',
      element: <DriverStopPage />,
      handle: titled((t, s) => withSearchId(s, 'chuyen', (id) => t('titles.delivery', { id }), t('titles.driverTrips'))),
    },
    { path: '/tai-xe/*', element: <Navigate to="/tai-xe" replace /> },
  ]),
]
