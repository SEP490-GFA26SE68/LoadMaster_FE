import { lazy } from 'react'
import type { RouteObject } from 'react-router'
import { ServerOnly } from '../ServerOnly'
import { guarded, titled } from './route-entry'

const UsersPage = lazy(() => import('@/features/admin/UsersPage').then((m) => ({ default: m.UsersPage })))
const AuditLogPage = lazy(() => import('@/features/admin/AuditLogPage').then((m) => ({ default: m.AuditLogPage })))
const ProfilePage = lazy(() => import('@/features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })))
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
const ContactsPage = lazy(() => import('@/features/contacts/ContactsPage').then((m) => ({ default: m.ContactsPage })))

/** Người dùng, nhật ký, màn của nền tảng, gói cước, lương và hồ sơ. */
export const adminRoutes: RouteObject[] = [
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
]
