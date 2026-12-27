import { createElement, lazy, Suspense, useEffect } from 'react'
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation, type RouteObject } from 'react-router'
import { Spinner } from '@/components/ui/Spinner'
import { useT, type TFunction } from '@/lib/i18n'
import { useChunk } from '@/lib/useChunk'
import type { Permission } from '@/features/auth/permissions'
import { useAuth } from '@/features/auth/AuthProvider'
import { GUEST_REGISTRATION, landingPath, PUBLIC_HOME, PUBLIC_PRIVACY, PUBLIC_SAMPLE_PLAN, PUBLIC_TERMS, REGISTRATION_SUCCESS, TRIAL_REGISTRATION } from '@/features/auth/landing'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { RequirePermission } from '@/features/auth/RequirePermission'
import { loadOptimizationSetupPage } from '@/features/optimization/setup-page-chunk'
import { StoreTripRoute } from '@/features/trips/StoreTripRoute'
import { viewerPageChunk } from '@/features/viewer3d/viewer-page-chunk'
import { NotFoundPage } from './NotFoundPage'
import { Providers } from './providers'
import { useRouteTitle, type RouteHandle, type TitleSource } from './route-title'
import { ServerOnly } from './ServerOnly'

/**
 * Mỗi màn là một chunk riêng: dispatcher không tải code tài xế, tablet kho
 * không tải recharts của dashboard, và Three.js chỉ nằm trong màn 3D.
 */
// Khung ứng dụng (thanh điều hướng, chuông, tìm nhanh và các `-api.ts` chúng đọc) tải lười: trang công khai và màn đăng nhập không cần nó
const loadAppShell = () => import('./AppShell')
const AppShell = lazy(() => loadAppShell().then((m) => ({ default: m.AppShell })))
const LoginPage = lazy(() => import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })))
const PasswordResetPage = lazy(() => import('@/features/auth/PasswordResetPage').then((m) => ({ default: m.PasswordResetPage })))
const DashboardPage = lazy(() => import('@/features/manager/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const TripListPage = lazy(() => import('@/features/trips/TripListPage').then((m) => ({ default: m.TripListPage })))
const TripFormPage = lazy(() => import('@/features/trips/TripFormPage').then((m) => ({ default: m.TripFormPage })))
const TripDetailPage = lazy(() => import('@/features/trips/TripDetailPage').then((m) => ({ default: m.TripDetailPage })))
const TripClaimsPage = lazy(() => import('@/features/trips/TripClaimsPage').then((m) => ({ default: m.TripClaimsPage })))
const OptimizationSetupPage = lazy(loadOptimizationSetupPage)
const PlanComparisonPage = lazy(() => import('@/features/trips/PlanComparisonPage').then((m) => ({ default: m.PlanComparisonPage })))
const VehicleTransferPage = lazy(() => import('@/features/vehicle-transfers/VehicleTransferPage').then(m => ({ default: m.VehicleTransferPage })))
const WarehouseVehiclesPage = lazy(() => import('@/features/warehouse/WarehouseVehiclesPage').then((m) => ({ default: m.WarehouseVehiclesPage })))
const WarehousePage = lazy(() => import('@/features/warehouse/WarehousePage').then((m) => ({ default: m.WarehousePage })))
const CompanyWarehousesPage = lazy(() =>
  import('@/features/company-warehouses/CompanyWarehousesPage')
    .then((m) => ({ default: m.CompanyWarehousesPage }))
)
const MyTripsPage = lazy(() => import('@/features/driver/MyTripsPage').then((m) => ({ default: m.MyTripsPage })))
const DriverStopPage = lazy(() => import('@/features/driver/DriverStopPage').then((m) => ({ default: m.DriverStopPage })))
const FleetPage = lazy(() => import('@/features/fleet/FleetPage').then((m) => ({ default: m.FleetPage })))
const VehicleDetailPage = lazy(() => import('@/features/fleet/VehicleDetailPage').then((m) => ({ default: m.VehicleDetailPage })))
const UsersPage = lazy(() => import('@/features/admin/UsersPage').then((m) => ({ default: m.UsersPage })))
const AuditLogPage = lazy(() => import('@/features/admin/AuditLogPage').then((m) => ({ default: m.AuditLogPage })))
const ProfilePage = lazy(() => import('@/features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })))
// Review 1 (LM-104): kho kiện (FE-3b-03), loại xe, báo cáo chuyến; yêu cầu giao thay đơn hàng (FE-4b-02). Lô hàng và nhận hàng đã bỏ (FE-0-06): đường dẫn cũ là màn 404.
const PackageTypesPage = lazy(() => import('@/features/package-pool/PackageTypesPage').then((m) => ({ default: m.PackageTypesPage })))
const PackagesPage = lazy(() => import('@/features/package-pool/PackagesPage').then((m) => ({ default: m.PackagesPage })))
const PackageLabelsPage = lazy(() => import('@/features/package-pool/PackageLabelsPage').then((m) => ({ default: m.PackageLabelsPage })))
const PackageLookupPage = lazy(() => import('@/features/package-pool/PackageLookupPage').then((m) => ({ default: m.PackageLookupPage })))
const MonitoringPage = lazy(() => import('@/features/monitoring/MonitoringPage').then((m) => ({ default: m.MonitoringPage })))
const RequirementsPage = lazy(() => import('@/features/requirements/RequirementsPage').then((m) => ({ default: m.RequirementsPage })))
const VehicleTypesPage = lazy(() => import('@/features/vehicle-types/VehicleTypesPage').then((m) => ({ default: m.VehicleTypesPage })))
const TripReportPage = lazy(() => import('@/features/trips/TripReportPage').then((m) => ({ default: m.TripReportPage })))
const CompaniesPage = lazy(() => import('@/features/platform/CompaniesPage').then((m) => ({ default: m.CompaniesPage })))
const CompanyProfilePage = lazy(() => import('@/features/company-profile/CompanyProfilePage').then((m) => ({ default: m.CompanyProfilePage })))
const SupportPage = lazy(() => import('@/features/support/SupportPage').then((m) => ({ default: m.SupportPage })))
const PlansPage = lazy(() => import('@/features/platform/PlansPage').then((m) => ({ default: m.PlansPage })))
const SubscriptionHistoryPage = lazy(() => import('@/features/platform/SubscriptionHistoryPage').then((m) => ({ default: m.SubscriptionHistoryPage })))
const TrialRequestsPage = lazy(() => import('@/features/platform/TrialRequestsPage').then((m) => ({ default: m.TrialRequestsPage })))
const AssistantStatsPage = lazy(() => import('@/features/platform/assistant-stats/AssistantStatsPage').then((m) => ({ default: m.AssistantStatsPage })))
const AssistantLearningPage = lazy(() => import('@/features/platform/assistant-learning/AssistantLearningPage').then((m) => ({ default: m.AssistantLearningPage })))
const BillingPage = lazy(() => import('@/features/billing/BillingPage').then((m) => ({ default: m.BillingPage })))
const PayrollPage = lazy(() => import('@/features/payroll/PayrollPage').then((m) => ({ default: m.PayrollPage })))
const PayslipPage = lazy(() => import('@/features/payroll/PayslipPage').then((m) => ({ default: m.PayslipPage })))
const PaymentSimulationPage = lazy(() => import('@/features/billing/PaymentSimulationPage').then((m) => ({ default: m.PaymentSimulationPage })))
const PaymentResultPage = lazy(() => import('@/features/billing/PaymentResultPage').then((m) => ({ default: m.PaymentResultPage })))
// Trang công khai (giới thiệu, bảng giá, chính sách bảo mật, điều khoản sử dụng) và màn liên hệ của khách gửi từ trang giới thiệu
const LandingPage = lazy(() => import('@/features/marketing/LandingPage').then((m) => ({ default: m.LandingPage })))
const PricingPage = lazy(() => import('@/features/marketing/PricingPage').then((m) => ({ default: m.PricingPage })))
const PrivacyPage = lazy(() => import('@/features/marketing/privacy/PrivacyPage').then((m) => ({ default: m.PrivacyPage })))
const TermsPage = lazy(() => import('@/features/marketing/terms/TermsPage').then((m) => ({ default: m.TermsPage })))
const SamplePlanPage = lazy(() => import('@/features/marketing/sample-plan/SamplePlanPage').then((m) => ({ default: m.SamplePlanPage })))
const ContactsPage = lazy(() => import('@/features/contacts/ContactsPage').then((m) => ({ default: m.ContactsPage })))
const TrialRegistrationPage = lazy(() => import('@/features/trial-registration/TrialRegistrationPage').then((m) => ({ default: m.TrialRegistrationPage })))
const GuestRegistrationPage = lazy(() => import('@/features/registration/GuestRegistrationPage').then((m) => ({ default: m.GuestRegistrationPage })))
const RegistrationSuccessPage = lazy(() => import('@/features/registration/RegistrationSuccessPage').then((m) => ({ default: m.RegistrationSuccessPage })))
const StyleSheetPage = lazy(() => import('./design-system/StyleSheetPage').then((m) => ({ default: m.StyleSheetPage })))
const ComponentSheetPage = lazy(() => import('./design-system/ComponentSheetPage').then((m) => ({ default: m.ComponentSheetPage })))
const CustomersPage = lazy(() => import('@/features/customers/CustomersPage').then((m) => ({ default: m.CustomersPage })))
const WarehouseCustomersPage = lazy(() =>
  import('@/features/warehouse/WarehouseCustomersPage').then(
    (m) => ({ default: m.WarehouseCustomersPage }),
  ),
)
/**
 * Gốc `/`: người đã đăng nhập về màn chính của vai trò; khách sang trang giới thiệu, giữ query và neo. Trong lúc mở lại phiên Keycloak
 * chưa quyết gì, để khách không bị đẩy đi rồi mới biết là đã đăng nhập.
 */
function RootLandingPage() {
  const { user, status } = useAuth()
  const { search, hash } = useLocation()
  if (status === 'restoring') return null
  if (user) return <Navigate to={landingPath(user.role)} replace />
  return <Navigate to={`${PUBLIC_HOME}${search}${hash}`} replace />
}

/** Layout của mỗi nhóm route: chờ chunk của màn và đặt tiêu đề tab theo `handle` của route (LM-100). */
function RouteOutlet() {
  useRouteTitle()
  return (
    <Suspense fallback={<ScreenFallback />}>
      <Outlet />
    </Suspense>
  )
}

/** Chờ chunk của một màn. */
function ScreenFallback() {
  const t = useT()
  return (
    <div className="flex flex-1 items-center justify-center p-8" role="status" aria-label={t('common.loadingScreen')}>
      <Spinner />
    </div>
  )
}

/** Planner nạp bằng state (`useChunk`), không `lazy`: màn nặng nhất của app không đứng thêm nhịp 300 ms của `Suspense`. */
function PlannerScreen() {
  const ViewerPage = useChunk(viewerPageChunk)
  return ViewerPage ? createElement(ViewerPage) : <ScreenFallback />
}

/** Màn đăng nhập tải sẵn khung ứng dụng trong lúc người dùng gõ: đăng nhập xong không phải chờ thêm chunk đó. */
function LoginOutlet() {
  useEffect(() => {
    void loadAppShell()
  }, [])
  return <RouteOutlet />
}

/** Chờ chunk của khung ứng dụng: cùng vòng quay với lúc chờ chunk của màn, phủ cả khung nhìn. */
function ShellFallback() {
  const t = useT()
  return (
    <div className="flex h-dvh items-center justify-center bg-app" role="status" aria-label={t('common.loadingScreen')}>
      <Spinner />
    </div>
  )
}

/** Nhóm route cần một quyền (D-41): thiếu quyền thì màn 403 thay cho màn đích, tab mang tên màn 403. */
function guarded(permission: Permission, children: RouteObject[]): RouteObject {
  return { element: <RequirePermission permission={permission} />, handle: { permission } satisfies RouteHandle, children }
}

/** Tên màn trên tab (nhánh `titles` của từ điển); màn có mã thì hàm đọc mã từ đường dẫn hoặc truy vấn. */
function titled(title: (t: TFunction, source: TitleSource) => string): RouteHandle {
  return { title }
}

/** Mã trên đường dẫn (`:tripId`, `:vehicleId`): route khai đúng tên tham số nên khớp route là có mã. */
const idParam = ({ params }: TitleSource, name: string) => ({ id: params[name] ?? '' })

/** Màn có mã trên truy vấn (`?chuyen=`): có mã thì kèm mã, chưa chọn thì tên chung. */
function withSearchId(source: TitleSource, name: string, withId: (id: string) => string, plain: string): string {
  const id = source.search.get(name)
  return id ? withId(id) : plain
}

/** Bảng route của ứng dụng; test dựng lại bằng `createMemoryRouter(routes)` để kiểm `handle` (tiêu đề tab). */
export const routes: RouteObject[] = [
  {
    errorElement: <NotFoundPage />,
    children: [
      {
        path: '/dang-nhap',
        element: <LoginOutlet />,
        children: [{ index: true, element: <LoginPage />, handle: titled((t) => t('titles.login')) }],
      },
      {
        path: '/quen-mat-khau',
        element: <RouteOutlet />,
        children: [{ index: true, element: <PasswordResetPage />, handle: titled((t) => t('titles.passwordReset')) }],
      },

      // Trang công khai: khách chưa đăng nhập mở được. Khách mở `/` thấy trang giới thiệu công khai trực tiếp.
      {
        element: <RouteOutlet />,
        children: [
          { path: '/', element: <RootLandingPage />, handle: titled((t) => t('titles.landing')) },
          { path: '/gioi-thieu', element: <LandingPage />, handle: titled((t) => t('titles.landing')) },
          { path: '/bang-gia', element: <PricingPage />, handle: titled((t) => t('titles.pricing')) },
          { path: PUBLIC_PRIVACY, element: <PrivacyPage />, handle: titled((t) => t('titles.privacy')) },
          { path: PUBLIC_TERMS, element: <TermsPage />, handle: titled((t) => t('titles.terms')) },
          { path: PUBLIC_SAMPLE_PLAN, element: <SamplePlanPage />, handle: titled((t) => t('titles.samplePlan')) },
          { path: TRIAL_REGISTRATION, element: <TrialRegistrationPage />, handle: titled((t) => t('titles.trialRegistration')) },
          { path: GUEST_REGISTRATION, element: <GuestRegistrationPage />, handle: titled((t) => t('titles.guestRegistration')) },
          { path: REGISTRATION_SUCCESS, element: <RegistrationSuccessPage />, handle: titled((t) => t('titles.registrationSuccess')) },
        ],
      },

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
            children: [
              {
                element: <RouteOutlet />,
                children: [
                  guarded('dashboard.view', [
                    { path: '/tong-quan', element: <DashboardPage />, handle: titled((t) => t('titles.dashboard')) },
                    { path: '/dashboard', element: <Navigate to="/tong-quan" replace />, handle: titled((t) => t('titles.dashboard')) },
                  ]),
                  guarded('trips.view', [
                    { path: '/chuyen', element: <TripListPage />, handle: titled((t) => t('titles.trips')) },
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
                  guarded('users.manage', [{ path: '/nguoi-dung', element: <UsersPage />, handle: titled((t) => t('titles.users')) }]),
                  guarded('audit.view', [{ path: '/nhat-ky', element: <AuditLogPage />, handle: titled((t) => t('titles.audit')) }]),
                  // Công ty: màn chính của quản trị hệ thống (FE-8-06, D-65)
                  guarded('companies.manage', [{ path: '/nen-tang/cong-ty', element: <CompaniesPage />, handle: titled((t) => t('titles.companies')) }]),
                  // Thông tin công ty của chính mình: quản trị công ty
                  guarded('companyProfile.manage', [{ path: '/cong-ty', element: <CompanyProfilePage />, handle: titled((t) => t('titles.companyProfile')) }]),
                  // Yêu cầu hỗ trợ của mọi công ty: màn chính của Hỗ trợ khách hàng (FE-8-07). Người dùng công ty gửi yêu cầu ở hộp thoại của menu tài khoản
                  guarded('support.handle', [{ path: '/ho-tro', element: <SupportPage />, handle: titled((t) => t('titles.support')) }]),
                  // Liên hệ của khách gửi từ trang giới thiệu: ba vai trò nền tảng
                  guarded('contacts.handle', [{ path: '/lien-he-khach', element: <ContactsPage />, handle: titled((t) => t('titles.contacts')) }]),
                  // Danh mục gói cước & Lịch sử gói cước (FE-8-02)
                  guarded('subscriptionPlans.manage', [
                    { path: '/nen-tang/goi', element: <PlansPage />, handle: titled((t) => t('titles.subscriptionPlans')) },
                    { path: '/nen-tang/lich-su-goi', element: <SubscriptionHistoryPage />, handle: titled((t) => t('titles.subscriptionHistory')) },
                  ]),
                  // Đơn yêu cầu tạo tài khoản dùng thử
                  guarded('trialRequests.manage', [{ path: '/nen-tang/yeu-cau-dung-thu', element: <ServerOnly feature="companies"><TrialRequestsPage /></ServerOnly>, handle: titled((t) => t('titles.trialRequests')) }]),
                  // Số đếm xu hướng của trợ lý Lumo ở trang công khai: hai vai trò nền tảng, chỉ khi nhóm `assistant` nối máy chủ (kho mẫu về màn chính)
                  guarded('assistantStats.view', [{ path: '/nen-tang/tro-ly-lumo', element: <AssistantStatsPage />, handle: titled((t) => t('titles.assistantStats')) }]),
                  // Lumo học (xem câu trả lời yếu, soạn nháp, duyệt kiến thức): quản trị hệ thống và hỗ trợ khách hàng, chỉ khi nhóm `assistant` nối máy chủ (kho mẫu về màn chính)
                  guarded('assistantLearning.manage', [{ path: '/nen-tang/lumo-hoc', element: <AssistantLearningPage />, handle: titled((t) => t('titles.assistantLearning')) }]),
                  // Gói cước và credit của công ty, thanh toán giả lập (FE-8-03, FE-8-04): quản trị công ty
                  guarded('billing.manage', [
                    { path: '/goi-cuoc', element: <BillingPage />, handle: titled((t) => t('titles.billing')) },
                    { path: '/thanh-toan/gia-lap', element: <PaymentSimulationPage />, handle: titled((t) => t('titles.payment')) },
                    { path: '/thanh-toan/ket-qua', element: <PaymentResultPage />, handle: titled((t) => t('titles.paymentResult')) },
                  ]),
                  // Bảng lương tài xế, điều phối và kho: quản lý công ty
                  guarded('payroll.manage', [
                    { path: '/bang-luong', element: <ServerOnly feature="payroll"><PayrollPage /></ServerOnly>, handle: titled((t) => t('titles.payroll')) },
                  ]),
                  // Phiếu lương: điều phối viên và nhân viên kho xem của mình
                  guarded('payroll.viewOwn', [
                    { path: '/phieu-luong', element: <ServerOnly feature="payroll"><PayslipPage /></ServerOnly>, handle: titled((t) => t('titles.dispatcherPayroll')) },
                  ]),
                  // Hồ sơ cá nhân (LM-096): mọi người đã đăng nhập, không cần quyền riêng.
                  { path: '/ho-so', element: <ProfilePage />, handle: titled((t) => t('titles.profile')) },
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
                ],
              },
            ],
          },

          // Màn toàn màn hình, không nav rail (theo bản design).
          {
            element: <RouteOutlet />,
            children: [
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
            ],
          },
        ],
      },

      // Tài liệu bàn giao cho đội dev/design, dựng từ chính component thật.
      {
        element: <RouteOutlet />,
        children: [
          { path: '/kieu-dang', element: <StyleSheetPage />, handle: titled((t) => t('titles.styleSheet')) },
          { path: '/thanh-phan', element: <ComponentSheetPage />, handle: titled((t) => t('titles.componentSheet')) },
        ],
      },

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
