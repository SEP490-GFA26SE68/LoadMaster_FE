import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { TooltipProvider } from '@/components/ui/Tooltip'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import { NavRail } from './NavRail'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['warehouse', 'trips', 'payroll']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => ['warehouse', 'trips', 'payroll'].includes(feature),
}))

/** Thanh của nhân viên kho khi nối máy chủ: Kho (việc của ca) đứng đầu, đủ các màn chỉ máy chủ mới có; kho mẫu thì không có Xe trong kho. */
test('nhân viên kho nối máy chủ: Kho đứng đầu, có Xe trong kho và đánh dấu đúng màn đang mở', () => {
  signedInAs('warehouse')
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <AuthProvider>
          <TooltipProvider>
            <MemoryRouter initialEntries={['/kho/xe']}>
              <NavRail />
            </MemoryRouter>
          </TooltipProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
  const nav = within(screen.getByRole('navigation'))
  expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual(['Kho', 'Tra cứu kiện', 'Xe trong kho', 'Kho kiện', 'Khách hàng', 'Phiếu lương'])
  expect(nav.getByRole('link', { name: 'Xe trong kho' })).toHaveAttribute('aria-current', 'page')
  expect(nav.getByRole('link', { name: 'Kho' })).not.toHaveAttribute('aria-current')
})
