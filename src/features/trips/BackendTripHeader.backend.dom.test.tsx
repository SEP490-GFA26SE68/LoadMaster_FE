import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Permission } from '@/features/auth/permissions'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import type { Role } from '@/types/user'
import { envelope, stubBackend } from '@/test/fake-backend'
import { BackendTripHeader } from './BackendTripHeader'
import type { TripDetailApiResponse } from './trips-api'

const role = vi.hoisted(() => ({ current: 'dispatcher' }))
vi.mock('@/features/auth/useCan', async () => {
  const { can } = await import('@/features/auth/permissions')
  return { useCan: () => (permission: Permission) => can(role.current as Role, permission) }
})
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

const TRIP = {
  id: 5, tripCode: 'TRIP-5', tripName: 'Bình Dương đi Tây Ninh', status: 'PLANNED', createdAt: '2026-12-26T21:40:00', departureTime: '2026-12-28T07:00:00',
  vehicleId: 1, vehicleName: 'Hino 500', licensePlate: '51C-123.45', driverId: null, driverName: null, originName: 'Kho Bình Dương', originAddress: 'Dĩ An',
} as unknown as TripDetailApiResponse

const plan = (id: number, approved: boolean) => ({
  id, tripId: 5, jobUuid: 'job-1', objective: 'GON_NHAT', candidateLabel: null, volumeUtilization: '0.5', approved, placements: [], unplaced: [],
})

beforeEach(() => {
  role.current = 'dispatcher'
  connectApiAuth(() => Promise.resolve('token-1'))
})
afterEach(() => vi.unstubAllGlobals())

function show(trip: Partial<TripDetailApiResponse>, plans: ReturnType<typeof plan>[], stopCount = 3) {
  stubBackend({ 'GET /api/trips/5/load-plans': { body: envelope({ tripId: 5, plans }) } })
  const onAssign = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter>
          <BackendTripHeader trip={{ ...TRIP, ...trip } as TripDetailApiResponse} stopCount={stopCount} onAssign={onAssign} />
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
  return { user: userEvent.setup(), onAssign }
}

test('phương án chờ duyệt: trạng thái ở đầu màn, "Xem và duyệt" mở đúng phương án, "Tối ưu lại" lùi thành việc phụ', async () => {
  show({}, [plan(61, false)])
  expect(await screen.findByRole('link', { name: 'Xem và duyệt' })).toHaveAttribute('href', '/chuyen/TRIP-5/phuong-an?revision=61')
  expect(screen.getByRole('link', { name: 'Tối ưu lại' })).toHaveAttribute('href', '/chuyen/TRIP-5/toi-uu')
  expect(screen.getByRole('heading', { level: 1, name: 'Bình Dương đi Tây Ninh' })).toBeInTheDocument()
  expect(screen.getByText('Đã lập kế hoạch')).toBeInTheDocument()
  expect(screen.getByText('Chờ duyệt')).toBeInTheDocument()
  expect(screen.getByText(/Xuất phát .*07:00.* từ Kho Bình Dương/)).toBeInTheDocument()
})

test('chuyến Nháp chưa có điểm giao: việc kế tiếp là đưa yêu cầu giao vào chuyến', async () => {
  const { user, onAssign } = show({ status: 'DRAFT' }, [], 0)
  await user.click(await screen.findByRole('button', { name: 'Gán yêu cầu giao vào chuyến' }))
  expect(onAssign).toHaveBeenCalledTimes(1)
})

test('việc ít dùng nằm sau "Thao tác"; đóng hộp huỷ thì con trỏ về nút đó', async () => {
  const { user } = show({}, [])
  const trigger = await screen.findByRole('button', { name: 'Thao tác' })
  await user.click(trigger)
  const items = (await screen.findAllByRole('menuitem')).map((item) => item.textContent)
  expect(items).toEqual(['Sửa chuyến', 'Đổi xe', 'In nhãn QR', 'Huỷ chuyến'])
  await user.click(screen.getByRole('menuitem', { name: 'Huỷ chuyến' }))
  await screen.findByRole('dialog')
  await user.keyboard('{Escape}')
  await waitFor(() => expect(trigger).toHaveFocus())
})

test('quản lý công ty chỉ xem: không có nút ghi nào ở đầu màn', async () => {
  role.current = 'companyManager'
  show({}, [plan(61, false)])
  expect(await screen.findByRole('link', { name: 'Xem phương án 3D' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Tối ưu lại' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Thao tác' })).not.toBeInTheDocument()
})

test('chuyến đã giao: báo cáo nằm trong menu', async () => {
  const { user } = show({ status: 'DELIVERED' }, [plan(61, true)])
  await user.click(await screen.findByRole('button', { name: 'Thao tác' }))
  expect(await screen.findByRole('menuitem', { name: 'Báo cáo chuyến' })).toHaveAttribute('href', '/chuyen/TRIP-5/bao-cao')
})
