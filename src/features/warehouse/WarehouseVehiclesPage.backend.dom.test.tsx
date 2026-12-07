import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeRoutes } from '@/test/fake-backend'
import type { PresenceVehicle } from './vehicle-presence-api'
import { WarehouseVehiclesPage } from './WarehouseVehiclesPage'

/**
 * Màn Xe trong kho trong khung ứng dụng (bản máy chủ): dải tiêu đề có nút Làm mới; dùng điều hướng chung thay nút quay lại (đọc lại, không ghi), bảng xe
 * nói trạng thái bằng chữ đã dịch — không mã thô của máy chủ, không mã người làm —, danh sách rỗng là trạng thái rỗng có lời.
 */
const auth = vi.hoisted(() => ({ user: { id: '7', companyId: '1', role: 'warehouse' } }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuthSafe: () => auth, useAuth: () => auth }))
vi.mock('@/lib/backend-config', () => ({ usesBackend: () => true, backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['warehouse']), keycloak: { url: '', realm: '', clientId: '' } } }))

const path = '/api/warehouse/vehicle-presence'
const vehicle: PresenceVehicle = { id: 6, name: 'V6', license_plate: 'TEST-6', status: 'AVAILABLE', presence_status: 'AT_WAREHOUSE', current_warehouse_id: 101, observed_at: '2030-01-01T07:00:00Z', actor_name: 'Warehouse A' }
const vehiclePage = (data: PresenceVehicle[]) => ({ ...envelope(data), page: 0, size: 20, totalElements: data.length, totalPages: 1, last: true })
const routes = (extra: FakeRoutes = {}): FakeRoutes => ({
  [`GET ${path}/warehouses`]: { body: envelope([{ id: 101, name: 'A1' }]) },
  [`GET ${path}/101/vehicles`]: { body: vehiclePage([vehicle]) },
  [`GET ${path}/101/transfers`]: { body: { ...envelope([]), totalPages: 0, last: true } },
  [`GET ${path}/101/vehicles/6/events`]: { body: envelope([{ id: 1, eventType: 'CHECK_IN', actorId: 7, warehouseId: 101, recordedAt: '2030-01-01T07:00:00Z' }]) },
  ...extra,
})

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter><I18nProvider><WarehouseVehiclesPage /></I18nProvider></MemoryRouter></QueryClientProvider>)
}

async function chooseWarehouse(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('option', { name: 'A1' })
  await user.selectOptions(screen.getByRole('combobox', { name: 'Kho được phân công' }), '101')
}

beforeEach(() => { auth.user = { id: '7', companyId: '1', role: 'warehouse' }; connectApiAuth(() => Promise.resolve('synthetic')) })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

test('shared navigation replaces the header return link; Refresh appears once a warehouse is chosen and only reads again', async () => {
  const { calls } = stubBackend(routes())
  mount()
  const user = userEvent.setup()
  const header = screen.getByRole('heading', { level: 1, name: 'Xe trong kho' }).closest('header') as HTMLElement
  expect(within(header).queryByRole('link', { name: 'Về chuyến cần xếp' })).not.toBeInTheDocument()
  expect(within(header).queryByRole('button', { name: 'Làm mới' })).not.toBeInTheDocument()
  // Chưa chọn kho: hai thẻ nói cần chọn kho, không có bảng
  expect(screen.getByText('Chưa chọn kho')).toBeInTheDocument()
  expect(screen.getByText('Chọn kho để xem điều chuyển')).toBeInTheDocument()

  await chooseWarehouse(user)
  await screen.findByText('TEST-6 · V6')
  const reads = () => calls.filter(call => call.path === `${path}/101/vehicles`).length
  const before = reads()
  await user.click(await within(header).findByRole('button', { name: 'Làm mới' }))
  await vi.waitFor(() => expect(reads()).toBeGreaterThan(before))
  expect(calls.every(call => call.method === 'GET')).toBe(true)
})

test('the table speaks in labels, not server codes or person ids', async () => {
  stubBackend(routes())
  mount()
  await chooseWarehouse(userEvent.setup())
  const row = (await screen.findByText('TEST-6 · V6')).closest('tr') as HTMLElement
  expect(within(row).getByText('Đang ở kho')).toBeInTheDocument()
  expect(within(row).getByText('A1')).toBeInTheDocument()
  expect(within(row).getByText('Sẵn sàng')).toBeInTheDocument()
  expect(within(row).getByText('Warehouse A')).toBeInTheDocument()
  expect(within(row).queryByText(/AVAILABLE|AT_WAREHOUSE|#\d/)).not.toBeInTheDocument()
  expect(within(row).getByRole('button', { name: 'Tôi xác nhận xe đang tại kho' })).toBeEnabled()
})

test('history opens as a read-only dialog naming the warehouse, never the raw ids', async () => {
  const { calls } = stubBackend(routes())
  mount()
  const user = userEvent.setup()
  await chooseWarehouse(user)
  await user.click(await screen.findByRole('button', { name: 'Lịch sử xác nhận' }))
  const dialog = await screen.findByRole('dialog', { name: 'Lịch sử xác nhận' })
  expect(await within(dialog).findByText('Xe đến kho')).toBeInTheDocument()
  expect(within(dialog).getByText('A1')).toBeInTheDocument()
  expect(within(dialog).queryByText(/#\d/)).not.toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Đóng' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(calls.every(call => call.method === 'GET')).toBe(true)
})

test('an empty result is an empty state with a way forward, not a bare sentence', async () => {
  stubBackend(routes({ [`GET ${path}/101/vehicles`]: { body: vehiclePage([]) } }))
  mount()
  await chooseWarehouse(userEvent.setup())
  expect(await screen.findByRole('heading', { name: 'Xe thuộc công ty (0)' })).toBeInTheDocument()
  expect(screen.getByText('Không tìm thấy xe phù hợp.')).toBeInTheDocument()
  expect(screen.getByText(/tắt "Chỉ xe đang ở kho đã chọn"/)).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
})
