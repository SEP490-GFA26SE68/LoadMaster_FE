import { lazy } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import { loadOptimizationSetupPage } from '@/features/optimization/setup-page-chunk'
import { StoreTripRoute } from '@/features/trips/StoreTripRoute'
import { ServerOnly } from '../ServerOnly'
import { guarded, idParam, titled } from './route-entry'

const DashboardPage = lazy(() => import('@/features/manager/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const TripListPage = lazy(() => import('@/features/trips/TripListPage').then((m) => ({ default: m.TripListPage })))
const TripFormPage = lazy(() => import('@/features/trips/TripFormPage').then((m) => ({ default: m.TripFormPage })))
const TripDetailPage = lazy(() => import('@/features/trips/TripDetailPage').then((m) => ({ default: m.TripDetailPage })))
const DockYardPage = lazy(() => import('@/features/dock-yard/DockYardPage').then((m) => ({ default: m.DockYardPage })))
const TripClaimsPage = lazy(() => import('@/features/trips/TripClaimsPage').then((m) => ({ default: m.TripClaimsPage })))
const OptimizationSetupPage = lazy(loadOptimizationSetupPage)
const PlanComparisonPage = lazy(() => import('@/features/trips/PlanComparisonPage').then((m) => ({ default: m.PlanComparisonPage })))
const VehicleTransferPage = lazy(() => import('@/features/vehicle-transfers/VehicleTransferPage').then(m => ({ default: m.VehicleTransferPage })))
const CompanyWarehousesPage = lazy(() =>
  import('@/features/company-warehouses/CompanyWarehousesPage')
    .then((m) => ({ default: m.CompanyWarehousesPage }))
)
const FleetPage = lazy(() => import('@/features/fleet/FleetPage').then((m) => ({ default: m.FleetPage })))
const VehicleDetailPage = lazy(() => import('@/features/fleet/VehicleDetailPage').then((m) => ({ default: m.VehicleDetailPage })))
const CustomersPage = lazy(() => import('@/features/customers/CustomersPage').then((m) => ({ default: m.CustomersPage })))

/** Bảng điều khiển, chuyến, tối ưu, so sánh, đội xe, khách hàng, kho bãi của công ty. */
export const planningRoutes: RouteObject[] = [
  guarded('dashboard.view', [
    { path: '/tong-quan', element: <DashboardPage />, handle: titled((t) => t('titles.dashboard')) },
    { path: '/dashboard', element: <Navigate to="/tong-quan" replace />, handle: titled((t) => t('titles.dashboard')) },
  ]),
  guarded('trips.view', [
    { path: '/chuyen', element: <TripListPage />, handle: titled((t) => t('titles.trips')) },
    { path: '/san-kho', element: <DockYardPage />, handle: titled((t) => t('titles.dockYard')) },
    { path: '/phieu-xin-chuyen', element: <TripClaimsPage />, handle: titled((t) => t('titles.tripClaims')) },
    { path: '/chuyen/:tripId', element: <TripDetailPage />, handle: titled((t, s) => t('titles.trip', idParam(s, 'tripId'))) },
  ]),
  guarded('trips.edit', [
    { path: '/chuyen/moi', element: <StoreTripRoute><TripFormPage /></StoreTripRoute>, handle: titled((t) => t('titles.newTrip')) },
    { path: '/chuyen/:tripId/sua', element: <StoreTripRoute><TripFormPage /></StoreTripRoute>, handle: titled((t, s) => t('titles.editTrip', idParam(s, 'tripId'))) },
  ]),
  guarded('optimization.run', [
    { path: '/chuyen/:tripId/toi-uu', element: <StoreTripRoute><OptimizationSetupPage /></StoreTripRoute>, handle: titled((t, s) => t('titles.optimize', idParam(s, 'tripId'))) },
  ]),
  guarded('plans.view', [
    { path: '/chuyen/:tripId/so-sanh', element: <StoreTripRoute><PlanComparisonPage /></StoreTripRoute>, handle: titled((t, s) => t('titles.compare', idParam(s, 'tripId'))) },
  ]),
  guarded('fleet.view', [
    { path: '/doi-xe', element: <FleetPage />, handle: titled((t) => t('titles.fleet')) },
    { path: '/doi-xe/:vehicleId', element: <VehicleDetailPage />, handle: titled((t, s) => t('titles.vehicle', idParam(s, 'vehicleId'))) },
  ]),
  guarded('customers.manage', [{ path: '/khach-hang', element: <CustomersPage />, handle: titled((t) => t('nav.customers')) }]),
  guarded('companyWarehouses.manage', [
    {
      path: '/quan-ly-kho',
      element: <ServerOnly feature="companies"><CompanyWarehousesPage /></ServerOnly>,
      handle: titled((t) => t('companyWarehouses.title')),
    },
  ]),
  guarded('fleet.edit', [{ path: '/doi-xe/dieu-chuyen', element: <VehicleTransferPage />, handle: titled(t => t('transfers.title')) }, { path: '/doi-xe/moi', element: <VehicleDetailPage />, handle: titled((t) => t('titles.newVehicle')) }]),
]
