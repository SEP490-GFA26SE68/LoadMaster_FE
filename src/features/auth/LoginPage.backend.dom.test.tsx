import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { AuthProvider } from './AuthProvider'
import type { KeycloakSession } from './keycloak-session'
import { LoginPage } from './LoginPage'

/** Mọi nhóm dữ liệu đã nối máy chủ: chuyến, xe, kiện trên màn là dữ liệu thật. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips', 'fleet', 'packages']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: () => true,
}))

window.matchMedia ??= (query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
})

const session = {
  start: vi.fn(() => Promise.resolve(false)),
  login: vi.fn(() => Promise.resolve()),
  logout: vi.fn(() => Promise.resolve()),
  token: vi.fn(() => Promise.resolve(null)),
  refreshToken: vi.fn(() => Promise.resolve(null)),
  reject: vi.fn(),
  onEnded: vi.fn(() => () => {}),
} satisfies KeycloakSession

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 404, text: () => Promise.resolve('') } as Response)))
})
afterEach(() => vi.unstubAllGlobals())

test('when trips, vehicles and packages all come from the server, the login screen does not call them sample data', async () => {
  render(
    <I18nProvider>
      <AuthProvider source="keycloak" keycloak={session}>
        <MemoryRouter initialEntries={['/dang-nhap']}>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    </I18nProvider>,
  )

  await screen.findByRole('link', { name: 'Quên mật khẩu?' })
  expect(screen.queryByText(/dữ liệu mẫu/)).not.toBeInTheDocument()
})
