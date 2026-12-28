import { lazy } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import { StoreTripRoute } from '@/features/trips/StoreTripRoute'
import { ServerOnly } from '../ServerOnly'
import { guarded, idParam, titled, withSearchId } from './route-entry'

const WarehouseVehiclesPage = lazy(() => import('@/features/warehouse/WarehouseVehiclesPage').then((m) => ({ default: m.WarehouseVehiclesPage })))
const WarehousePage = lazy(() => import('@/features/warehouse/WarehousePage').then((m) => ({ default: m.WarehousePage })))
const PackageTypesPage = lazy(() => import('@/features/package-pool/PackageTypesPage').then((m) => ({ default: m.PackageTypesPage })))
const PackagesPage = lazy(() => import('@/features/package-pool/PackagesPage').then((m) => ({ default: m.PackagesPage })))
const PackageLabelsPage = lazy(() => import('@/features/package-pool/PackageLabelsPage').then((m) => ({ default: m.PackageLabelsPage })))
const PackageLookupPage = lazy(() => import('@/features/package-pool/PackageLookupPage').then((m) => ({ default: m.PackageLookupPage })))
const MonitoringPage = lazy(() => import('@/features/monitoring/MonitoringPage').then((m) => ({ default: m.MonitoringPage })))
const RequirementsPage = lazy(() => import('@/features/requirements/RequirementsPage').then((m) => ({ default: m.RequirementsPage })))
const VehicleTypesPage = lazy(() => import('@/features/vehicle-types/VehicleTypesPage').then((m) => ({ default: m.VehicleTypesPage })))
const TripReportPage = lazy(() => import('@/features/trips/TripReportPage').then((m) => ({ default: m.TripReportPage })))
const WarehouseCustomersPage = lazy(() =>
  import('@/features/warehouse/WarehouseCustomersPage').then(
    (m) => ({ default: m.WarehouseCustomersPage }),
  ),
)

/** Kho kiện, màn kho, yêu cầu giao, giám sát, loại xe, báo cáo chuyến. */
export const goodsRoutes: RouteObject[] = [
  // Kho kiện (FE-3b-03): điều phối viên quản lý, quản lý công ty xem (`packages.view`); loại kiện là của điều phối viên
  guarded('packages.view', [{ path: '/kien-hang', element: <PackagesPage />, handle: titled((t) => t('titles.packages')) }]),
  // `/kho` là danh sách chuyến cần xếp; `/kho?chuyen=<mã>` là phiên xếp của chuyến đó (LM-086).
  guarded('warehouse.operate', [{
    path: '/kho',
    element: <WarehousePage />,
    handle: titled((t, s) => withSearchId(s, 'chuyen', (id) => t('titles.loading', { id }), t('titles.warehouse'))),
  }]),

  guarded('warehouse.operate', [
    {
      path: '/kho-khach-hang',
      element: <ServerOnly feature="trips"><WarehouseCustomersPage /></ServerOnly>,
      handle: titled((t) => t('warehouseCustomers.title')),
    },
    { path: '/kho/xe', element: <WarehouseVehiclesPage />, handle: titled((t) => t('warehouse.presence.pageTitle')) },
  ]),
  guarded('packages.manage', [
    { path: '/loai-kien', element: <PackageTypesPage />, handle: titled((t) => t('titles.packageTypes')) },
  ]),
  // In nhãn (FE-3b-05) và Tra cứu kiện (FE-3b-06): điều phối viên và nhân viên kho — kho mở từ màn chính `/kho`
  guarded('labels.print', [{ path: '/kien-hang/nhan', element: <PackageLabelsPage />, handle: titled((t) => t('titles.labels')) }]),
  guarded('packages.lookup', [{ path: '/tra-cuu-kien', element: <PackageLookupPage />, handle: titled((t) => t('titles.lookup')) }]),
  // Yêu cầu giao (FE-4b-02, D-72): quản lý công ty tạo và sửa, điều phối viên xem và đưa vào chuyến. Đường dẫn cũ của màn Đơn
  // hàng chuyển hướng sang đây (PRD v2 mục 9)
  guarded('requirements.view', [
    { path: '/yeu-cau-giao', element: <RequirementsPage />, handle: titled((t) => t('titles.requirements')) },
    { path: '/don-hang', element: <Navigate to="/yeu-cau-giao" replace />, handle: titled((t) => t('titles.requirements')) },
  ]),
  // Giám sát chuyến Đang vận chuyển (FE-6-10, D-86): điều phối viên và quản lý công ty
  guarded('monitoring.view', [{ path: '/giam-sat', element: <MonitoringPage />, handle: titled((t) => t('titles.monitoring')) }]),
  // Loại xe, báo cáo chuyến (LM-104)
  guarded('fleet.view', [{ path: '/doi-xe/loai-xe', element: <VehicleTypesPage />, handle: titled((t) => t('titles.vehicleTypes')) }]),
  guarded('trips.view', [
    { path: '/chuyen/:tripId/bao-cao', element: <StoreTripRoute><TripReportPage /></StoreTripRoute>, handle: titled((t, s) => t('titles.tripReport', idParam(s, 'tripId'))) },
  ]),
]
