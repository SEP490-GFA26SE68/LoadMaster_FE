import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'
import { PricingPage } from './PricingPage'

/**
 * Bảng giá khi danh mục gói đọc máy chủ (nhóm `billing`) và bộ tối ưu chạy ở máy chủ (nhóm `trips`). Danh mục giả lập đúng dữ liệu
 * production (04/12/2026): tên gói và `features` là chữ tiếng Việt tự do của máy chủ, có cả lời hứa web không viết ("Hỗ trợ 24/7",
 * "SLA 99.5%"). Trang không hiện chữ nào của `features`, tên gói theo ngôn ngữ đang chọn, và không có câu "bản demo tối ưu ở hạng Tiêu
 * chuẩn" — máy chủ chạy đúng hạng của từng gói.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['billing', 'trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'billing' || feature === 'trips',
}))

const SLOW = { timeout: 5000 }

const plan = (id: number, tier: string, name: string, priceVnd: number, monthlyCredits: number, algorithmTier: string, features: string) => ({
  id, planCode: tier, name, priceVnd, tier, monthlyCredits, algorithmTier, features, billingCycle: 'MONTHLY', maxVehicles: null,
  maxMonthlyJobs: null, active: true,
})

const CATALOGUE = [
  plan(1, 'BASIC', 'Gói Cơ Bản (Basic)', 1_200_000, 3_000, 'EP_DBLF', 'Tối ưu 3D cơ bản, Hỗ trợ qua email'),
  plan(2, 'PRO', 'Gói Chuyên Nghiệp (Pro)', 3_500_000, 10_000, 'EP_DBLF_GA', 'Thuật toán nâng cao, Hỗ trợ 24/7'),
  plan(3, 'ULTIMATE', 'Gói Toàn Diện AI (Ultimate)', 7_900_000, 30_000, 'EP_DBLF_GA_AI', 'AI tối ưu, SLA 99.5%'),
]

function renderPricing() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider source="mock">
          <MemoryRouter initialEntries={['/bang-gia']}>
            <PricingPage />
          </MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  sessionStorage.clear()
  stubBackend({ 'GET /api/subscription/plans': { body: envelope(CATALOGUE) } })
})
afterEach(() => {
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

test('in English the server catalogue shows English names, three algorithm tiers and none of the server’s free-text features', async () => {
  sessionStorage.setItem('loadmaster.ngon-ngu', 'en')
  renderPricing()
  await screen.findByRole('group', { name: 'Ultimate AI' }, SLOW)

  expect(within(screen.getByRole('main')).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toStrictEqual([
    'Basic', 'Pro', 'Ultimate AI', 'Every plan includes',
  ])
  const tiers = ['Basic', 'Pro', 'Ultimate AI'].map(
    (name) => within(screen.getByRole('group', { name })).getByText('Algorithm tier', { exact: false }).closest('h3')?.textContent,
  )
  expect(tiers).toStrictEqual(['Algorithm tier · Standard', 'Algorithm tier · Advanced', 'Algorithm tier · AI (Lumo Ultimate)'])
  expect(screen.getByRole('group', { name: 'Basic' })).toHaveTextContent(/≈ 1,500\s*3D optimizations per month/)

  expect(document.body).not.toHaveTextContent(/Gói Cơ Bản|Chuyên Nghiệp|Toàn Diện|24\/7|SLA|Hỗ trợ qua email/)
  expect(screen.queryByText(/The demo currently optimizes/)).not.toBeInTheDocument()
})

test('in Vietnamese the names come from the dictionary too, not the server', async () => {
  renderPricing()
  await screen.findByRole('group', { name: 'Gói Toàn diện AI' }, SLOW)
  expect(screen.getByRole('group', { name: 'Gói Cơ bản' })).toBeInTheDocument()
  expect(screen.queryByText('Gói Cơ Bản (Basic)')).not.toBeInTheDocument()
  expect(screen.queryByText(/Bản demo hiện tối ưu/)).not.toBeInTheDocument()
})
