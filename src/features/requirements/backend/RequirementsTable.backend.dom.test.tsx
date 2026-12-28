import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'
import { signedInAs } from '@/test/signed-in'
import { RequirementsPage } from './RequirementsPage'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: () => true,
}))

const REQUIREMENT = {
  id: 15, companyId: 1, customerId: 3, customerName: 'Nước Suối An Phú', destination: '12 Lê Lợi, Quận 1',
  destinationLat: null, destinationLng: null, deadline: '2026-11-12T17:00:00', priority: 'NORMAL', status: 'PENDING', packageIds: [],
  expectedPackageCount: 5, receivedPackageCount: 2, note: null, tripId: null, tripCode: null, createdBy: 1, createdAt: '2026-11-01T08:00:00',
}

beforeEach(() => {
  connectApiAuth(async () => 'token')
  signedInAs('dispatcher')
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-12T22:30:00+07:00') })
  const rows = [
    REQUIREMENT,
    { ...REQUIREMENT, id: 16, customerName: null, priority: 'URGENT', destinations: [{ stopName: 'Kho Dĩ An', address: '215 Quốc lộ 1K', packageCount: 1 }], status: 'ASSIGNED', tripId: 4, tripCode: 'TRIP-2026-1101' },
    { ...REQUIREMENT, id: 17, status: 'IN_TRIP', tripId: 5, tripCode: 'TRIP-2026-1102' },
  ]
  stubBackend({ 'GET /api/delivery-requirements': { body: { ...envelope(rows), page: 0, size: 25, totalElements: 3, totalPages: 1, last: true } } })
})

afterEach(() => {
  connectApiAuth(async () => null)
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('a requirement row leads with the customer, prints the address once and keeps ordinary values out of chips', async () => {
  render(
    <I18nProvider><AuthProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><RequirementsPage /></MemoryRouter>
      </QueryClientProvider>
    </AuthProvider></I18nProvider>,
  )
  const open = await screen.findByRole('button', { name: /^Xem chi tiết yêu cầu 15/ })
  expect(within(screen.getByRole('table')).getAllByRole('columnheader').map((cell) => cell.textContent))
    .toStrictEqual(['Khách hàng · điểm đến', 'Hạn giao', 'Ưu tiên', 'Kiện', 'Trạng thái', 'Thao tác'])
  expect(open).toHaveTextContent('Nước Suối An Phú')
  const first = open.closest('tr')!
  expect(within(first).getAllByText('12 Lê Lợi, Quận 1')).toHaveLength(1)
  expect(within(first).queryByText('15')).toBeNull()
  expect(first).not.toHaveTextContent('Tạo ')
  expect(within(first).getByText('Bình thường').className).not.toMatch(/badge|bg-/)

  // Chưa có tên khách thì điểm đến đứng đầu; tên điểm khác địa chỉ thì in cả hai
  const second = screen.getByRole('button', { name: /^Xem chi tiết yêu cầu 16/ }).closest('tr')!
  expect(within(second).getByText('Kho Dĩ An')).toBeInTheDocument()
  expect(within(second).getByText('215 Quốc lộ 1K')).toBeInTheDocument()
  // Mã chuyến nằm ngay dưới chip trạng thái, không còn cột Chuyến; chưa vào chuyến thì không có dòng đó
  const status = within(second).getByText('Đã vào chuyến').closest('td')!
  expect(within(status).getByRole('button', { name: 'TRIP-2026-1101' })).toBeInTheDocument()
  expect(within(within(first).getByText('Chờ xếp chuyến').closest('td')!).queryByRole('button')).toBeNull()
  // Hạn đã qua thì nói quá bao lâu; xe đã chạy thì thôi vì máy chủ không có trạng thái đã giao của yêu cầu
  expect(within(first).getByText('quá hạn 5 giờ').className).toMatch(/text-danger/)
  expect(screen.getByRole('button', { name: /^Xem chi tiết yêu cầu 17/ }).closest('tr')).not.toHaveTextContent('quá hạn')
  expect(within(second).getByText('Khẩn').className).toMatch(/badge/)
  expect(screen.queryByText(/Khối lượng là tổng khối lượng/)).toBeNull()
})
