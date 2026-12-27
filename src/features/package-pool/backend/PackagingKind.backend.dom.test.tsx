import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'
import { PackageFormDialog } from './PackageFormDialog'
import type { CargoPackage } from './packages-api'

/** Ô "Bao bì" của form thêm / sửa kiện (máy chủ): lưu cùng kiện, mở lại đúng giá trị đã lưu, để trống được, máy chủ cũ thì ô trống. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['packages', 'trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'packages' || feature === 'trips',
}))

/** Kiện của máy chủ chưa có trường bao bì. */
const OLD_SERVER_PACKAGE: CargoPackage = {
  id: '5', orderId: '42', packageTypeId: undefined, deliveryRequirementId: '7', customerName: null, receivedPackageCount: null,
  expectedPackageCount: null, packageCode: 'LB-0005', customerPackageCode: 'LB-0005', trackingBarcode: null, qrToken: 'qr-5', lengthCm: 60,
  widthCm: 40, heightCm: 30, weightKg: 12.5, handlingClass: 'STANDARD', destination: '12 Lê Lợi, Quận 1', status: 'PENDING', flag: null,
  isPinned: false, packageName: 'Tủ lạnh', note: null, orientation: null, uprightOnly: null, fragilityLevel: null, stackable: null, maxTopLoadKg: null,
}
const PACKAGE_DTO = {
  id: 5, orderId: 42, packageTypeId: null, deliveryRequirementId: 7, customerName: null, receivedPackageCount: null, expectedPackageCount: null,
  packageCode: 'LB-0005', trackingBarcode: null, qrToken: 'qr-5', actualLength: 60, actualWidth: 40, actualHeight: 30, actualWeightKg: 12.5,
  handlingClass: 'STANDARD', destination: '12 Lê Lợi, Quận 1', status: 'PENDING', flag: null, isPinned: false, packageName: 'Tủ lạnh', note: null,
  orientation: null, uprightOnly: null, fragilityLevel: null, stackable: null, maxTopLoadKg: null,
}
const REQUIREMENT = {
  id: 7, companyId: 1, customerId: 1, customerName: 'Khách gửi', destination: 'KCN Hoà Khánh', destinationLat: null, destinationLng: null,
  deadline: '2027-01-01T12:00:00', priority: 'NORMAL', status: 'PENDING', expectedPackageCount: 30, receivedPackageCount: 0, packageIds: [],
  note: null, tripId: null, tripCode: null, createdBy: 1, createdAt: '2026-12-01T12:00:00',
}
const EMPTY_PAGE = { success: true, data: [], page: 0, size: 100, totalElements: 0, totalPages: 0, last: true }
const NO_TYPES = { 'GET /api/package-types': { body: EMPTY_PAGE } }

beforeEach(() => connectApiAuth(() => Promise.resolve('token-1')))
afterEach(() => vi.unstubAllGlobals())

function renderForm(editPackage?: CargoPackage) {
  const saved = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider><PackageFormDialog editPackage={editPackage} onClose={vi.fn()} onDone={saved} onUpdated={saved} /></I18nProvider>
    </QueryClientProvider>,
  )
  return { saved, user: userEvent.setup() }
}

type User = ReturnType<typeof userEvent.setup>
const packaging = () => screen.getByRole('combobox', { name: 'Bao bì' })
async function choosePackaging(user: User, option: string) {
  await user.click(packaging())
  await user.click(await screen.findByRole('option', { name: option }))
}
async function save(user: User) {
  const button = screen.getByRole('button', { name: 'Lưu thay đổi' })
  await vi.waitFor(() => expect(button).toBeEnabled())
  await user.click(button)
}

test('a saved packaging is shown when the package is opened again, and a new choice is sent', async () => {
  const backend = stubBackend({ ...NO_TYPES, 'PUT /api/packages/5': { body: envelope({ ...PACKAGE_DTO, packagingKind: 'PALLET' }) } })
  const { saved, user } = renderForm({ ...OLD_SERVER_PACKAGE, packagingKind: 'WOOD_CRATE' })
  expect(packaging()).toHaveTextContent('Thùng gỗ')

  await choosePackaging(user, 'Pallet')
  await save(user)
  await vi.waitFor(() => expect(saved).toHaveBeenCalledOnce())
  const body = backend.calls.find((call) => call.method === 'PUT')?.body
  expect(body).toMatchObject({ packagingKind: 'PALLET' })
  expect(body).not.toHaveProperty('clearFields')
  expect(saved.mock.calls[0]?.[0]).toMatchObject({ packagingKind: 'PALLET' })
})

test('an older server returns no packaging: the field is empty, nothing is reported and nothing about it is sent', async () => {
  const backend = stubBackend({ ...NO_TYPES, 'PUT /api/packages/5': { body: envelope(PACKAGE_DTO) } })
  const { saved, user } = renderForm(OLD_SERVER_PACKAGE)
  expect(packaging()).toHaveTextContent('Chưa cấu hình')
  expect(packaging()).not.toHaveAttribute('aria-invalid', 'true')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  await save(user)
  await vi.waitFor(() => expect(saved).toHaveBeenCalledOnce())
  const body = backend.calls.find((call) => call.method === 'PUT')?.body
  expect(body).not.toHaveProperty('packagingKind')
  expect(body).not.toHaveProperty('clearFields')
})

test('emptying a saved packaging asks the server to clear it', async () => {
  const backend = stubBackend({ ...NO_TYPES, 'PUT /api/packages/5': { body: envelope(PACKAGE_DTO) } })
  const { saved, user } = renderForm({ ...OLD_SERVER_PACKAGE, packagingKind: 'SOFT_BAG' })
  await choosePackaging(user, 'Chưa cấu hình')
  await save(user)
  await vi.waitFor(() => expect(saved).toHaveBeenCalledOnce())
  const body = backend.calls.find((call) => call.method === 'PUT')?.body
  expect(body).toMatchObject({ clearFields: ['packagingKind'] })
  expect(body).not.toHaveProperty('packagingKind')
})

test('a value the server does not know is told at the field in the words of the app', async () => {
  stubBackend({ ...NO_TYPES, 'PUT /api/packages/5': {
    status: 400, body: { success: false, code: 'PACKAGE_PACKAGING_KIND_INVALID', message: 'Unknown packaging kind (raw)' },
  } })
  const { saved, user } = renderForm({ ...OLD_SERVER_PACKAGE, packagingKind: 'PALLET' })
  await save(user)
  await vi.waitFor(() => expect(packaging()).toHaveAttribute('aria-invalid', 'true'))
  await vi.waitFor(() => expect(packaging()).toHaveFocus())
  expect(packaging()).toHaveAccessibleDescription('Bao bì đã chọn không có trong danh sách của máy chủ. Chọn loại khác hoặc để trống.')
  expect(screen.queryByText(/raw/)).not.toBeInTheDocument()
  expect(saved).not.toHaveBeenCalled()
})

test('a new wooden crate is created with its packaging', async () => {
  const backend = stubBackend({
    ...NO_TYPES,
    'GET /api/delivery-requirements': { body: { ...EMPTY_PAGE, data: [REQUIREMENT], totalElements: 1, totalPages: 1 } },
    'POST /api/packages/batch': { status: 201, body: envelope([{ ...PACKAGE_DTO, packagingKind: 'WOOD_CRATE' }]) },
  })
  const { saved, user } = renderForm()
  const submit = screen.getByRole('button', { name: 'Thêm kiện' })
  await vi.waitFor(() => expect(submit).toBeEnabled())
  await user.click(screen.getByRole('combobox', { name: /Yêu cầu giao/ }))
  await user.click(await screen.findByRole('option', { name: /#7/ }))
  for (const label of ['Dài', 'Rộng', 'Cao']) await user.type(screen.getByRole('spinbutton', { name: label }), '10')
  expect(packaging()).toHaveTextContent('Chưa cấu hình')
  await choosePackaging(user, 'Thùng gỗ')
  await user.click(submit)
  await vi.waitFor(() => expect(saved).toHaveBeenCalledOnce())
  expect(backend.calls.find((call) => call.method === 'POST')?.body).toMatchObject({ packagingKind: 'WOOD_CRATE' })
})

test('a package with a package type still declares its own packaging', () => {
  stubBackend(NO_TYPES)
  renderForm({ ...OLD_SERVER_PACKAGE, packageTypeId: '9', packagingKind: 'FOAM_BOX' })
  expect(packaging()).toHaveTextContent('Thùng xốp')
})
