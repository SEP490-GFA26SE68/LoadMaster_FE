import { lazy, useEffect } from 'react'
import { Navigate, useLocation, type RouteObject } from 'react-router'
import { useAuth } from '@/features/auth/AuthProvider'
import { GUEST_REGISTRATION, landingPath, PUBLIC_HOME, PUBLIC_PRIVACY, PUBLIC_SAMPLE_PLAN, PUBLIC_TERMS, REGISTRATION_SUCCESS, TRIAL_REGISTRATION } from '@/features/auth/landing'
import { loadAppShell } from './app-shell-chunk'
import { RouteOutlet } from './RouteOutlet'
import { titled } from './route-entry'

const LoginPage = lazy(() => import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })))
const PasswordResetPage = lazy(() => import('@/features/auth/PasswordResetPage').then((m) => ({ default: m.PasswordResetPage })))
const LandingPage = lazy(() => import('@/features/marketing/LandingPage').then((m) => ({ default: m.LandingPage })))
const PricingPage = lazy(() => import('@/features/marketing/PricingPage').then((m) => ({ default: m.PricingPage })))
const PrivacyPage = lazy(() => import('@/features/marketing/privacy/PrivacyPage').then((m) => ({ default: m.PrivacyPage })))
const TermsPage = lazy(() => import('@/features/marketing/terms/TermsPage').then((m) => ({ default: m.TermsPage })))
const SamplePlanPage = lazy(() => import('@/features/marketing/sample-plan/SamplePlanPage').then((m) => ({ default: m.SamplePlanPage })))
const TrialRegistrationPage = lazy(() => import('@/features/trial-registration/TrialRegistrationPage').then((m) => ({ default: m.TrialRegistrationPage })))
const GuestRegistrationPage = lazy(() => import('@/features/registration/GuestRegistrationPage').then((m) => ({ default: m.GuestRegistrationPage })))
const RegistrationSuccessPage = lazy(() => import('@/features/registration/RegistrationSuccessPage').then((m) => ({ default: m.RegistrationSuccessPage })))
const StyleSheetPage = lazy(() => import('../design-system/StyleSheetPage').then((m) => ({ default: m.StyleSheetPage })))
const ComponentSheetPage = lazy(() => import('../design-system/ComponentSheetPage').then((m) => ({ default: m.ComponentSheetPage })))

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

/** Màn đăng nhập tải sẵn khung ứng dụng trong lúc người dùng gõ: đăng nhập xong không phải chờ thêm chunk đó. */
function LoginOutlet() {
  useEffect(() => {
    void loadAppShell()
  }, [])
  return <RouteOutlet />
}

/** Đăng nhập, đặt mật khẩu mới và các trang công khai: không cần phiên. */
export const publicRoutes: RouteObject[] = [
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
]

export const docsRoutes: RouteObject[] = [
  // Tài liệu bàn giao cho đội dev/design, dựng từ chính component thật.
  {
    element: <RouteOutlet />,
    children: [
      { path: '/kieu-dang', element: <StyleSheetPage />, handle: titled((t) => t('titles.styleSheet')) },
      { path: '/thanh-phan', element: <ComponentSheetPage />, handle: titled((t) => t('titles.componentSheet')) },
    ],
  },
]
