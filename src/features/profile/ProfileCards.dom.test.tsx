import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { ProfilePage } from './ProfilePage'

/** Ba thẻ chỉ đọc của Hồ sơ — Công ty, Tuỳ chọn, Quyền — và chip trạng thái, ở kho mẫu. */
const SLOW = { timeout: 4000 }

/** Test đổi ngôn ngữ không để lại gì cho test sau. */
afterEach(() => sessionStorage.clear())

function renderProfile(role: Role) {
  signedInAs(role)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/ho-so']}>
            <ProfilePage />
          </MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

test('a company account sees its company, without being told it is active', async () => {
  renderProfile('dispatcher')
  expect(within(screen.getByRole('complementary', { name: 'Tài khoản' })).queryByText('Đang hoạt động')).toBeNull()
  const company = screen.getByRole('region', { name: 'Công ty' })
  expect(await within(company).findByText('LOG-001', undefined, SLOW)).toBeInTheDocument()
  expect(within(company).getByText('Mã công ty')).toBeInTheDocument()
  expect(within(company).getByText('Vùng làm việc')).toBeInTheDocument()
  expect(within(company).getByText('Chưa gán vùng')).toBeInTheDocument()
})

test('a platform account belongs to no company, so it has no company card', () => {
  renderProfile('systemManager')
  expect(screen.queryByRole('region', { name: 'Công ty' })).not.toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Tuỳ chọn' })).toBeInTheDocument()
})

test('the permissions are those of the role, by area, with nothing the role lacks', () => {
  renderProfile('driver')
  const permissions = within(screen.getByRole('region', { name: 'Quyền của bạn' }))
  expect(permissions.getByText('Tài xế')).toBeInTheDocument()
  expect(permissions.queryByText('Gói cước và credit')).not.toBeInTheDocument()
  expect(permissions.queryByText('Quản lý người dùng')).not.toBeInTheDocument()
})

test('the language is chosen here and changes the screen in place', async () => {
  const user = userEvent.setup()
  renderProfile('warehouse')
  const preferences = within(screen.getByRole('region', { name: 'Tuỳ chọn' }))
  await user.click(preferences.getByRole('button', { name: /English/ }))
  expect(await screen.findByRole('heading', { level: 1, name: 'My profile' })).toBeInTheDocument()
  const company = within(screen.getByRole('region', { name: 'Company' }))
  expect(await company.findByText('Work region')).toBeInTheDocument()
  expect(company.getByText('Not assigned')).toBeInTheDocument()
})

test('a long list of permissions opens on demand', async () => {
  const user = userEvent.setup()
  renderProfile('dispatcher')
  const permissions = within(screen.getByRole('region', { name: 'Quyền của bạn' }))
  expect(permissions.queryByText('Sự cố và gia hạn giao')).not.toBeInTheDocument()
  const toggle = permissions.getByRole('button', { name: 'Xem cả 21 quyền' })
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await user.click(toggle)
  expect(permissions.getByText('Sự cố và gia hạn giao')).toBeInTheDocument()
  expect(permissions.getByRole('button', { name: 'Thu gọn' })).toHaveAttribute('aria-expanded', 'true')
})

test('a short list of permissions needs no button', () => {
  renderProfile('systemManager')
  expect(within(screen.getByRole('region', { name: 'Quyền của bạn' })).queryByRole('button')).not.toBeInTheDocument()
})

test.each(['warehouse', 'driver'] as const)('the %s sees the company too, without the company screen', async (role) => {
  renderProfile(role)
  const company = within(screen.getByRole('region', { name: 'Công ty' }))
  expect(await company.findByText('Công ty TNHH Vận tải Long Bình', undefined, SLOW)).toBeInTheDocument()
  expect(company.queryByRole('alert')).not.toBeInTheDocument()
  expect(company.queryByRole('link')).not.toBeInTheDocument()
})
