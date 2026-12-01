import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { ProfilePage } from './ProfilePage'

/** Ba thẻ chỉ đọc của Hồ sơ — Công ty, Tuỳ chọn, Quyền — và chip trạng thái, ở kho mẫu. */
const SLOW = { timeout: 4000 }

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

test('a company account sees its status and its company', async () => {
  renderProfile('dispatcher')
  expect(within(screen.getByRole('complementary', { name: 'Tài khoản' })).getByText('Đang hoạt động')).toBeInTheDocument()
  const company = screen.getByRole('region', { name: 'Công ty' })
  expect(await within(company).findByText('LOG-001', undefined, SLOW)).toBeInTheDocument()
  expect(within(company).getByText('Mã công ty')).toBeInTheDocument()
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
})
