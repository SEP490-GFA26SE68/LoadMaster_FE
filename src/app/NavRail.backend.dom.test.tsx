import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { TooltipProvider } from '@/components/ui/Tooltip'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { assistantSession } from '@/features/marketing/assistant/assistant-session'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import { NavRail } from './NavRail'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['assistant']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'assistant',
}))

/**
 * Trợ lý AI nối máy chủ: nút "Trợ lý AI" nằm trên thanh điều hướng, ngay sau Tìm nhanh — không nổi đè lên bảng của màn. Khung chat là của
 * bề mặt ứng dụng (neo góc trên phải, `data-surface="app"`); mở thì focus vào ô gõ, đóng thì focus về nút trên thanh.
 */
window.matchMedia ??= (query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
})

afterEach(() => {
  cleanup()
  assistantSession.reset()
})

test('the AI assistant button sits on the nav bar right after quick search and opens the app panel under it', async () => {
  signedInAs('dispatcher')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider>
          <TooltipProvider>
            <MemoryRouter initialEntries={['/chuyen']}>
              <NavRail />
            </MemoryRouter>
          </TooltipProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
  const banner = within(screen.getByRole('banner'))
  const assistant = banner.getByRole('button', { name: 'Trợ lý AI' })
  const search = banner.getByRole('button', { name: 'Tìm nhanh' })
  expect(search.compareDocumentPosition(assistant) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(assistant).toHaveAttribute('aria-expanded', 'false')

  const user = userEvent.setup()
  await user.click(assistant)
  const panel = await screen.findByRole('dialog', { name: 'Lumo' }, { timeout: 4000 })
  expect(panel).toHaveAttribute('data-surface', 'app')
  expect(assistant).toHaveAttribute('aria-expanded', 'true')
  expect(within(panel).getByRole('textbox', { name: 'Câu hỏi của bạn' })).toHaveFocus()

  await user.click(within(panel).getByRole('button', { name: 'Đóng trợ lý' }))
  expect(assistant).toHaveAttribute('aria-expanded', 'false')
  expect(assistant).toHaveFocus()
})

/**
 * Số đếm xu hướng của trợ lý Lumo và màn Lumo học chỉ có khi nhóm `assistant` nối máy chủ: mục cuối của các vai trò nền tảng có quyền xem —
 * số đếm cho quản trị hệ thống và quản lý nền tảng, Lumo học (duyệt kiến thức) cho quản trị hệ thống và hỗ trợ khách hàng.
 */
function renderNav(role: Parameters<typeof signedInAs>[0]) {
  signedInAs(role)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider>
          <TooltipProvider>
            <MemoryRouter initialEntries={['/']}>
              <NavRail />
            </MemoryRouter>
          </TooltipProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
  return screen.getByRole('navigation')
}

test.each([
  ['systemManager', ['Gói cước', 'Lịch sử gói cước', 'Công ty', 'Đơn dùng thử', 'Trợ lý Lumo']],
  ['systemAdmin', ['Công ty', 'Người dùng', 'Nhật ký', 'Liên hệ của khách', 'Đơn dùng thử', 'Trợ lý Lumo', 'Lumo học']],
] as const)('the %s nav ends with the Lumo assistant counts when the assistant is on the server', (role, items) => {
  const nav = renderNav(role)
  expect(Array.from(nav.querySelectorAll('a')).map((link) => link.textContent)).toStrictEqual(items)
  expect(within(nav).getByRole('link', { name: 'Trợ lý Lumo' })).toHaveAttribute('href', '/nen-tang/tro-ly-lumo')
})

test.each([
  ['systemAdmin', ['Công ty', 'Người dùng', 'Nhật ký', 'Liên hệ của khách', 'Đơn dùng thử', 'Trợ lý Lumo', 'Lumo học']],
  ['systemSupporter', ['Hỗ trợ', 'Liên hệ của khách', 'Lumo học']],
] as const)('the %s nav has the Lumo learning screen last, linked to its route', (role, items) => {
  const nav = renderNav(role)
  expect(Array.from(nav.querySelectorAll('a')).map((link) => link.textContent)).toStrictEqual(items)
  expect(within(nav).getByRole('link', { name: 'Lumo học' })).toHaveAttribute('href', '/nen-tang/lumo-hoc')
})
