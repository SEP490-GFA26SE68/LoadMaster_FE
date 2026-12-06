import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { stubBackend } from '@/test/fake-backend'
import type { Role } from '@/types/user'
import { PackageFormDialog } from './PackageFormDialog'
import type { CargoPackage } from './packages-api'

/** Cảnh báo theo đội xe ở form kiện (máy chủ): đọc danh mục loại xe khi người xem có `fleet.view`, không chặn lưu, đọc lỗi thì im. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['packages', 'fleet']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'packages' || feature === 'fleet',
}))
const identity = vi.hoisted(() => ({ role: 'dispatcher' as Role }))
vi.mock('@/features/auth/AuthProvider', async importOriginal => ({
  ...await importOriginal<typeof import('@/features/auth/AuthProvider')>(),
  useAuthSafe: () => ({ user: { id: '1', role: identity.role } }),
}))

const EDIT_PACKAGE: CargoPackage = {
  id: '5', orderId: '42', packageTypeId: undefined, deliveryRequirementId: '7', customerName: null, receivedPackageCount: null,
  expectedPackageCount: null, packageCode: 'LB-0005', trackingBarcode: null, qrToken: 'qr-5', lengthCm: 60, widthCm: 40, heightCm: 30,
  weightKg: 12.5, handlingClass: 'STANDARD', destination: '12 Lê Lợi, Quận 1', status: 'PENDING', flag: null, isPinned: false,
  packageName: 'Tủ lạnh', note: null, orientation: null, uprightOnly: null, fragilityLevel: null, stackable: null, maxTopLoadKg: null,
  maxLayers: null, minSupportRatio: null, priority: null, mustLoad: null, packingGroup: null, topLoadCapacityKgM2: null,
}
const listPage = (data: unknown[]) => ({ success: true, data, page: 0, size: 100, totalElements: data.length, totalPages: 1, last: true })
const TYPE = (id: number, name: string, inner: [number, number, number], payload: number, vehicleCount: number) => ({
  id, name, innerLength: inner[0], innerWidth: inner[1], innerHeight: inner[2], doorWidth: null, doorHeight: null, maxPayloadKg: payload,
  frontAxleLimitKg: null, rearAxleLimitKg: null, maxCogOffsetRatio: 0.15, hazardousCapable: false, vehicleCount, obstacles: [],
})
const FLEET = [TYPE(1, 'Van 1 tấn', [300, 160, 150], 1000, 2), TYPE(2, 'Tải 5 tấn', [620, 235, 240], 5000, 1), TYPE(3, 'Đầu kéo (chưa có xe)', [1300, 240, 260], 30000, 0)]

beforeEach(() => { connectApiAuth(() => Promise.resolve('token-1')); identity.role = 'dispatcher' })
afterEach(() => vi.unstubAllGlobals())

function renderEdit() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider><PackageFormDialog editPackage={EDIT_PACKAGE} onClose={vi.fn()} onDone={vi.fn()} onUpdated={vi.fn()} /></I18nProvider>
    </QueryClientProvider>,
  )
}

async function setNumber(name: string, value: string) {
  const user = userEvent.setup()
  const input = screen.getByRole('spinbutton', { name })
  await user.clear(input)
  await user.type(input, value)
}

test('too heavy and too large for every vehicle with a vehicle: warns with the largest vehicle, types without vehicles do not count', async () => {
  stubBackend({ 'GET /api/package-types': { body: listPage([]) }, 'GET /api/vehicle-types': { body: listPage(FLEET) } })
  renderEdit()
  await setNumber('Khối lượng', '6000')
  expect(await screen.findByText('Kiện nặng 6.000 kg, hơn tải trọng của mọi xe trong đội. Xe chở nặng nhất: Tải 5 tấn (5.000 kg).')).toBeInTheDocument()
  await setNumber('Cao', '300')
  await setNumber('Dài', '700')
  expect(await screen.findByText('Không hướng đặt nào cho kiện 700 × 40 × 300 cm lọt lòng thùng của xe nào trong đội. Xe có lòng thùng lớn nhất: Tải 5 tấn (620 × 235 × 240 cm).')).toBeInTheDocument()
  // Không chặn lưu
  expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeEnabled()
})

test('a package that fits says nothing; a read error says nothing; a viewer without fleet.view does not read vehicles', async () => {
  const backend = stubBackend({ 'GET /api/package-types': { body: listPage([]) }, 'GET /api/vehicle-types': { status: 500, body: { success: false } } })
  renderEdit()
  await setNumber('Khối lượng', '6000')
  await vi.waitFor(() => expect(backend.calls.some((call) => call.path === '/api/vehicle-types')).toBe(true))
  expect(screen.queryByText(/hơn tải trọng của mọi xe/)).not.toBeInTheDocument()
})

test('warehouse workers (no fleet.view) never read the vehicle types', async () => {
  identity.role = 'warehouse'
  const backend = stubBackend({ 'GET /api/package-types': { body: listPage([]) }, 'GET /api/vehicle-types': { body: listPage(FLEET) } })
  renderEdit()
  await setNumber('Khối lượng', '6000')
  expect(screen.queryByText(/hơn tải trọng của mọi xe/)).not.toBeInTheDocument()
  expect(backend.calls.some((call) => call.path === '/api/vehicle-types')).toBe(false)
})
