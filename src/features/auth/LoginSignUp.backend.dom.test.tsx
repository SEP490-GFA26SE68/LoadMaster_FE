import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { LoginSignUp } from './LoginSignUp'

/** Khi nhóm `registration` nối backend, màn đăng nhập có lối vào hai luồng đăng ký ngay dưới form; cả hai là nút phụ. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['registration']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'registration',
}))

test('someone without an account finds both sign-up flows right under the sign-in form', () => {
  render(
    <I18nProvider>
      <MemoryRouter>
        <LoginSignUp />
      </MemoryRouter>
    </I18nProvider>,
  )

  expect(screen.getByRole('heading', { name: 'Công ty bạn chưa có tài khoản?' })).toBeInTheDocument()
  // Hai lối đọc lên là hai việc khác nhau: dùng thử miễn phí chờ duyệt, hay trả tiền là có tài khoản
  expect(screen.getByRole('link', { name: /^Dùng thử miễn phí 14 ngày\s*Gói Cơ bản, chờ LoadMaster duyệt$/ })).toHaveAttribute('href', '/dang-ky-trai-nghiem')
  expect(screen.getByRole('link', { name: /^Đăng ký dùng ngay\s*Thanh toán xong là có tài khoản$/ })).toHaveAttribute('href', '/dang-ky')
})
