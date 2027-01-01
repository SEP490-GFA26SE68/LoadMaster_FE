import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { envelope, page, stubBackend, type FakeRoutes } from '@/test/fake-backend'
import type { Role } from '@/types/user'
import { ProfileWorkCard } from './ProfileWorkCard'

vi.mock('@/lib/backend-config', () => {
  const features = new Set(['payroll', 'companies', 'trips', 'support', 'billing', 'users', 'driver', 'warehouse'])
  return {
    backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features, keycloak: { url: '', realm: '', clientId: '' } },
    usesBackend: (feature: string) => features.has(feature),
  }
})

const SLOW = { timeout: 4000 }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 1, 9))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const tripPage = (totalElements: number) => ({ body: { success: true, data: [], page: 0, size: 1, totalElements, totalPages: totalElements, last: totalElements <= 1 } })

function renderWork(role: Role, routes: FakeRoutes) {
  const server = stubBackend({ 'GET /api/support-tickets': { body: envelope(page([])) }, ...routes })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <AuthProvider>
          <MemoryRouter>
            <ProfileWorkCard role={role} />
          </MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
  return server
}

const row = (label: RegExp) => screen.getByText(label).closest('li') as HTMLElement

test('a driver reads the payslip of this month; no web screen shows it, so the row is not a link', async () => {
  const { calls } = renderWork('driver', {
    'GET /api/driver/payroll': { body: envelope({ period: '2026-12', driverId: 9, driverName: 'Đỗ Hải', calculated: true, status: 'LOCKED', totalSalaryVnd: 12_345_000 }) },
    'GET /api/users/me': { body: envelope({ id: 9 }) },
    'GET /api/driver/trips': { body: envelope([]) },
  })
  const payslip = within(row(/^Phiếu lương/))
  expect(await payslip.findByText(/12\.345\.000/, undefined, SLOW)).toBeInTheDocument()
  expect(payslip.getByText('Đã chốt')).toBeInTheDocument()
  expect(payslip.queryByRole('link')).not.toBeInTheDocument()
  expect(calls.filter(({ path }) => path === '/api/driver/payroll').map(({ query }) => query.period)).toEqual(['2026-12'])
})

test('a dispatcher opens the payslip and counts the trips still being planned', async () => {
  renderWork('dispatcher', {
    'GET /api/dispatcher/payroll': { body: envelope({ period: '2026-12', dispatcherId: 3, dispatcherName: 'Trần Mai', calculated: false, status: null }) },
    'GET /api/trips': tripPage(3),
  })
  const trips = screen.getByRole('link', { name: /^Chuyến đang lập kế hoạch/ })
  expect(await within(trips).findByText('6', undefined, SLOW)).toBeInTheDocument()
  // Việc đang chờ thì nổi lên; phiếu lương và yêu cầu hỗ trợ của mình chỉ để biết
  expect(row(/^Chuyến đang lập kế hoạch/)).toHaveAttribute('data-needs-you')
  expect(row(/^Phiếu lương/)).not.toHaveAttribute('data-needs-you')
  expect(row(/^Yêu cầu hỗ trợ của bạn/)).not.toHaveAttribute('data-needs-you')
  expect(screen.getByRole('link', { name: /^Phiếu lương/ })).toHaveAttribute('href', '/phieu-luong')
  expect(await within(row(/^Phiếu lương/)).findByText('Chưa tính', undefined, SLOW)).toBeInTheDocument()
})

test('a payslip the server refuses says so on its own row; the other rows still work', async () => {
  renderWork('dispatcher', {
    'GET /api/dispatcher/payroll': { status: 403, body: { success: false, code: 'FORBIDDEN', message: 'x' } },
    'GET /api/trips': tripPage(1),
  })
  expect(await within(row(/^Phiếu lương/)).findByText('—', undefined, SLOW)).toBeInTheDocument()
  expect(await within(row(/^Chuyến đang lập kế hoạch/)).findByText('2', undefined, SLOW)).toBeInTheDocument()
})

test('a company manager sees the warehouses, the trips on the road and the last pay period', async () => {
  const { calls } = renderWork('companyManager', {
    'GET /api/company-warehouses': { body: envelope([{ id: 1, isActive: true }, { id: 2, isActive: true }, { id: 3, isActive: false }]) },
    'GET /api/trips': tripPage(4),
    'GET /api/company/payroll/periods/2026-12': { status: 404, body: { success: false, code: 'PAYROLL_PERIOD_NOT_FOUND', message: 'x' } },
    'GET /api/company/payroll/periods/2026-11': { body: envelope({ period: '2026-11', status: 'LOCKED', drivers: [] }) },
  })
  expect(await within(row(/^Kho đang hoạt động/)).findByText('2', undefined, SLOW)).toBeInTheDocument()
  expect(await within(row(/^Chuyến đang vận chuyển/)).findByText('4', undefined, SLOW)).toBeInTheDocument()
  const payroll = within(row(/^Kỳ lương gần nhất/))
  expect(await payroll.findByText('11/2026', undefined, SLOW)).toBeInTheDocument()
  expect(payroll.getByText('Đã chốt')).toBeInTheDocument()
  expect(calls.filter(({ path }) => path.startsWith('/api/trips')).every(({ query }) => query.size === '1')).toBe(true)
})

test('a dispatcher with no trip to plan has nothing standing out', async () => {
  renderWork('dispatcher', { 'GET /api/dispatcher/payroll': { body: envelope({ calculated: false, status: null }) }, 'GET /api/trips': tripPage(0) })
  const trips = row(/^Chuyến đang lập kế hoạch/)
  expect(await within(trips).findByText('0', undefined, SLOW)).toBeInTheDocument()
  expect(trips).not.toHaveAttribute('data-needs-you')
})

test('a count of trips already on the road informs the manager; it is not work waiting for them', async () => {
  renderWork('companyManager', {
    'GET /api/company-warehouses': { body: envelope([]) },
    'GET /api/trips': tripPage(4),
    'GET /api/company/payroll/periods/2026-12': { body: envelope({ period: '2026-12', status: 'DRAFT', drivers: [] }) },
  })
  const trips = row(/^Chuyến đang vận chuyển/)
  expect(await within(trips).findByText('4', undefined, SLOW)).toBeInTheDocument()
  expect(trips).not.toHaveAttribute('data-needs-you')
})
