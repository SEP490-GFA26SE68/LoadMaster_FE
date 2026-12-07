import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import { PricingPage } from './PricingPage'

/**
 * Lối vào hai luồng đăng ký công khai khi nhóm `registration` nối backend (danh mục gói vẫn đọc kho mẫu): đầu trang có hai nút kính, thẻ
 * gói có "Đăng ký dùng ngay" (mọi gói) và "Dùng thử" cạnh "Tư vấn" (chỉ gói Basic). "Đăng ký dùng ngay" của thẻ rẻ nhất đủ dùng là nút chính
 * duy nhất của trang; "Nhận tư vấn" ở dải trời lùi thành nút kính.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['registration']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'registration',
}))

const SLOW = { timeout: 5000 }
const PRIMARY = 'from-primary-fill-from'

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

beforeEach(() => sessionStorage.clear())
afterEach(() => sessionStorage.clear())

test('guests see the sign-up entry points: header buttons and plan-card links, trial only on Basic', async () => {
  renderPricing()
  await screen.findByRole('heading', { level: 2, name: 'Gói Chuyên nghiệp' }, SLOW)

  const header = screen.getByRole('banner')
  expect(within(header).getByRole('link', { name: 'Đăng ký trải nghiệm' })).toHaveAttribute('href', '/dang-ky-trai-nghiem')
  expect(within(header).getByRole('link', { name: 'Đăng ký dùng ngay' })).toHaveAttribute('href', '/dang-ky')

  const basic = screen.getByRole('group', { name: 'Gói Cơ bản' })
  const register = within(basic).getByRole('link', { name: 'Đăng ký dùng ngay Gói Cơ bản' })
  expect(register).toHaveAttribute('href', '/dang-ky?planId=PLAN-001')
  // Gói Basic: "Dùng thử" và "Tư vấn" chung một hàng, mỗi nút nửa bề ngang
  expect(within(basic).getByRole('link', { name: 'Dùng thử Gói Cơ bản' })).toHaveAttribute('href', '/dang-ky-trai-nghiem?planId=PLAN-001')
  expect(within(basic).getByRole('link', { name: 'Tư vấn Gói Cơ bản' })).toHaveAttribute('href', '/gioi-thieu?goi=PLAN-001&loai=bao-gia#lien-he')
  // 1.000 lần mỗi tháng: Basic rẻ nhất đủ dùng — nút đăng ký của nó là nút chính duy nhất
  expect(register).toHaveClass(PRIMARY)
  expect(document.querySelectorAll(`.${PRIMARY}`)).toHaveLength(1)

  const pro = screen.getByRole('group', { name: 'Gói Chuyên nghiệp' })
  expect(within(pro).getByRole('link', { name: 'Đăng ký dùng ngay Gói Chuyên nghiệp' })).toHaveAttribute('href', '/dang-ky?planId=PLAN-002')
  expect(within(pro).queryByRole('link', { name: /Dùng thử/ })).not.toBeInTheDocument()
  expect(within(pro).getByRole('link', { name: 'Liên hệ tư vấn Gói Chuyên nghiệp' })).toHaveAttribute('href', '/gioi-thieu?goi=PLAN-002&loai=bao-gia#lien-he')
})

test('someone signed in sees no sign-up entry point: not in the header, not on a plan card', async () => {
  signedInAs('companyAdmin')
  renderPricing()
  await screen.findByRole('heading', { level: 2, name: 'Gói Chuyên nghiệp' }, SLOW)

  expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Vào ứng dụng' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Đăng ký/ })).not.toBeInTheDocument()
  // Thẻ còn đúng một nút: "Liên hệ tư vấn" — ở thẻ rẻ nhất đủ dùng là nút chính
  const basic = screen.getByRole('group', { name: 'Gói Cơ bản' })
  expect(within(basic).getAllByRole('link').map((link) => link.textContent)).toStrictEqual(['Liên hệ tư vấn Gói Cơ bản'])
})

test('the note under the plans tells guests they can register themselves, not that the team opens the account', async () => {
  renderPricing()
  await screen.findByRole('heading', { level: 2, name: 'Gói Chuyên nghiệp' }, SLOW)
  expect(screen.getByText(/tự đăng ký tài khoản công ty/)).toBeInTheDocument()
  expect(screen.queryByText(/đội LoadMaster mở tài khoản công ty sau khi trao đổi/)).not.toBeInTheDocument()
})
