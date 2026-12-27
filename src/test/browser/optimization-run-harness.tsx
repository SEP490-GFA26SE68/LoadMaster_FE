import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { RequirePermission } from '@/features/auth/RequirePermission'
import type { KeycloakSession } from '@/features/auth/keycloak-session'
import { BackendOptimizationSetupRoute } from '@/features/optimization/BackendOptimizationSetupPage'
import { I18nProvider, loadLocale } from '@/lib/i18n'
import { readInitialLocale } from '@/lib/i18n/locale'
import '@/index.css'

// Browser integration fixture, never an application entry point: the production setup screen and run dialog against a synthetic
// server (`e2e/optimization-run-fixture.ts`). The comparison route only shows where the run ended up.
const session: KeycloakSession = {
  start: async () => true,
  login: async () => {},
  logout: async () => {},
  token: async () => 'OFFLINE_E2E',
  refreshToken: async () => 'OFFLINE_E2E',
  reject: async () => {},
  onEnded: () => () => {},
}

function ComparisonStub() {
  const { search } = useLocation()
  return (
    <main className="p-6">
      <p data-compare-page={new URLSearchParams(search).get('lan-chay') ?? ''}>So sánh</p>
      <Link to="/chuyen/7/toi-uu">Thiết lập</Link>
    </main>
  )
}

// Như `src/main.tsx`: mở bằng `?lang=en` thì có từ điển trước khi vẽ.
await loadLocale(readInitialLocale())

createRoot(document.getElementById('root')!).render(
  <I18nProvider>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthProvider source="keycloak" keycloak={session}>
        <BrowserRouter>
          <Routes>
            <Route element={<RequireAuth />}>
              <Route element={<RequirePermission permission="optimization.run" />}>
                <Route
                  path="/chuyen/:tripId/toi-uu"
                  element={<div className="flex h-dvh overflow-hidden bg-app"><BackendOptimizationSetupRoute /></div>}
                />
              </Route>
              <Route path="/chuyen/:tripId/so-sanh" element={<ComparisonStub />} />
            </Route>
            <Route path="/dang-nhap" element={<p role="alert">Authentication required</p>} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  </I18nProvider>,
)
