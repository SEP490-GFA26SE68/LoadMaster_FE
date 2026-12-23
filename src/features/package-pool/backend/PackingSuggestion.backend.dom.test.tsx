import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'
import { PackageFormDialog } from './PackageFormDialog'
import type { CargoPackage } from './packages-api'

/** "Gợi ý quy tắc xếp hàng" ở form sửa kiện của máy chủ: điền các ô bằng số ước tính, không lưu, lý do dưới ô, cảnh báo khi tự mâu thuẫn. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['packages']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'packages',
}))

const EDIT_PACKAGE: CargoPackage = {
  id: '5', orderId: '42', packageTypeId: undefined, deliveryRequirementId: '7', customerName: null, receivedPackageCount: null,
  expectedPackageCount: null, packageCode: 'LB-0005', trackingBarcode: null, qrToken: 'qr-5', lengthCm: 60, widthCm: 40, heightCm: 30,
  weightKg: 12.5, handlingClass: 'STANDARD', destination: '12 Lê Lợi, Quận 1', status: 'PENDING', flag: null, isPinned: false,
  packageName: 'Tủ lạnh', note: null, orientation: null, uprightOnly: null, fragilityLevel: null, stackable: null, maxTopLoadKg: null,
}
const PACKAGE_DTO = {
  id: 5, orderId: 42, packageTypeId: null, deliveryRequirementId: 7, customerName: null, receivedPackageCount: null, expectedPackageCount: null,
  packageCode: 'LB-0005', trackingBarcode: null, qrToken: 'qr-5', actualLength: 60, actualWidth: 40, actualHeight: 30, actualWeightKg: 12.5,
  handlingClass: 'STANDARD', destination: '12 Lê Lợi, Quận 1', status: 'PENDING', flag: null, isPinned: false, packageName: 'Tủ lạnh', note: null,
  orientation: '0,2', uprightOnly: true, fragilityLevel: 3, stackable: null, maxTopLoadKg: 0,
}
const NO_TYPES = { success: true, data: [], page: 0, size: 100, totalElements: 0, totalPages: 0, last: true }

beforeEach(() => connectApiAuth(() => Promise.resolve('token-1')))
afterEach(() => vi.unstubAllGlobals())

function renderEdit(editPackage: CargoPackage = EDIT_PACKAGE, onUpdated = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <PackageFormDialog editPackage={editPackage} onClose={vi.fn()} onDone={vi.fn()} onUpdated={onUpdated} />
      </I18nProvider>
    </QueryClientProvider>,
  )
  return onUpdated
}

async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }))
  await user.click(await screen.findByRole('option', { name: option }))
}

const spin = (name: string) => screen.getByRole('spinbutton', { name })

const NEEDS = 'Chọn bao bì và nhập dài, rộng, cao của kiện trước khi điền gợi ý.'

const HIDDEN_FIELDS = ['topLoadCapacityKgM2', 'maxLayers', 'minSupportRatio', 'priority', 'mustLoad', 'packingGroup'] as const

test('fragile content: the suggestion turns "Hàng dễ vỡ" on with nothing on top, never saves on its own, and Save sends it', async () => {
  const backend = stubBackend({
    'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { body: envelope(PACKAGE_DTO) },
  })
  const onUpdated = renderEdit()
  const user = userEvent.setup()

  await choose(user, 'Bao bì', 'Carton 5 lớp')
  await choose(user, 'Hàng bên trong', 'Hàng dễ vỡ')
  await user.click(screen.getByRole('button', { name: 'Điền gợi ý' }))

  expect(screen.getByRole('switch', { name: 'Hàng dễ vỡ' })).toBeChecked()
  expect(spin('Tải trên tối đa')).toHaveValue(0)
  expect(screen.getByRole('combobox', { name: 'Giữ thẳng đứng' })).toHaveTextContent('Có')
  expect(screen.getByText('Hàng dễ vỡ → 0 kg, không đặt gì lên trên')).toBeInTheDocument()
  expect(screen.getByText('Đã điền gợi ý. Các số là ước tính — kiểm lại trước khi lưu.')).toBeInTheDocument()
  expect(backend.calls.some((call) => call.method === 'PUT')).toBe(false)

  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
  await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledOnce())
  const body = backend.calls.find((call) => call.method === 'PUT')?.body
  expect(body).toMatchObject({ orientation: '0,2', uprightOnly: true, fragilityLevel: 3, maxTopLoadKg: 0, packagingKind: 'CARTON_5PLY' })
  for (const field of HIDDEN_FIELDS) expect(body).not.toHaveProperty(field)
})

test('normal content: the estimated top load is filled with its reason, which goes away once the field is edited', async () => {
  stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  renderEdit()
  const user = userEvent.setup()
  await choose(user, 'Bao bì', 'Carton 5 lớp')
  await user.click(screen.getByRole('button', { name: 'Điền gợi ý' }))

  // Carton 5 lớp 60 × 40: sức chịu nén McKee 826,59 kg/m² × 0,24 m² → 198 kg
  expect(spin('Tải trên tối đa')).toHaveValue(198)
  expect(screen.getByRole('switch', { name: 'Hàng dễ vỡ' })).not.toBeChecked()
  expect(screen.getByText(/khoảng 198 kg/)).toBeInTheDocument()
  await user.clear(spin('Tải trên tối đa'))
  await user.type(spin('Tải trên tối đa'), '80')
  expect(screen.queryByText(/khoảng 198 kg/)).not.toBeInTheDocument()
})

test('the hint under the top load says what empty and 0 mean', async () => {
  stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  renderEdit()
  expect(spin('Tải trên tối đa')).toHaveAccessibleDescription(/Để trống.*không giới hạn.*0/)
})

test('fragile with a top load above 0 is told, without blocking the save', async () => {
  const backend = stubBackend({
    'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { body: envelope(PACKAGE_DTO) },
  })
  const onUpdated = renderEdit()
  const user = userEvent.setup()
  await user.type(spin('Tải trên tối đa'), '50')
  const warning = '"Hàng dễ vỡ" đang bật nên không đặt gì lên trên, dù "Tải trên tối đa" lớn hơn 0.'
  expect(screen.queryByText(warning)).not.toBeInTheDocument()
  await user.click(screen.getByRole('switch', { name: 'Hàng dễ vỡ' }))
  expect(screen.getByText(warning)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
  await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledOnce())
  expect(backend.calls.some((call) => call.method === 'PUT')).toBe(true)
})

test('a package saved with values the form no longer shows still saves: the hidden values are not sent and do not block', async () => {
  const backend = stubBackend({
    'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { body: envelope(PACKAGE_DTO) },
  })
  const old = { ...EDIT_PACKAGE, fragilityLevel: 6, maxLayers: 99, minSupportRatio: 4, priority: 9, packingGroup: 'G1' }
  const onUpdated = renderEdit(old)
  expect(screen.getByRole('switch', { name: 'Hàng dễ vỡ' })).toBeChecked()
  const save = screen.getByRole('button', { name: 'Lưu thay đổi' })
  await vi.waitFor(() => expect(save).toBeEnabled())
  await userEvent.setup().click(save)
  await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledOnce())
  const body = backend.calls.find((call) => call.method === 'PUT')?.body
  for (const field of HIDDEN_FIELDS) expect(body).not.toHaveProperty(field)
})

test('without dimensions the button is dimmed with the reason beside it', async () => {
  stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  renderEdit()
  const user = userEvent.setup()
  await choose(user, 'Bao bì', 'Thùng gỗ')
  const fill = screen.getByRole('button', { name: 'Điền gợi ý' })
  expect(fill).toBeEnabled()
  await user.clear(spin('Dài'))
  expect(fill).toBeDisabled()
  expect(fill).toHaveAccessibleDescription(NEEDS)
})

test('the suggestion reads the packaging of the form: one field only, and nothing to suggest until it is declared', async () => {
  stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  renderEdit()
  const user = userEvent.setup()
  expect(screen.getAllByRole('combobox', { name: 'Bao bì' })).toHaveLength(1)
  const fill = screen.getByRole('button', { name: 'Điền gợi ý' })
  expect(fill).toBeDisabled()
  expect(fill).toHaveAccessibleDescription(NEEDS)
  await choose(user, 'Bao bì', 'Thùng gỗ')
  expect(fill).toBeEnabled()
  expect(fill).not.toHaveAccessibleDescription(NEEDS)
})

test('a package with a package type gets its rules from the type: no suggestion block', async () => {
  stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  renderEdit({ ...EDIT_PACKAGE, packageTypeId: '9' })
  expect(screen.queryByRole('button', { name: 'Điền gợi ý' })).not.toBeInTheDocument()
})

test('an orientation the server cannot read is caught in the form, nothing is sent', async () => {
  const backend = stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  const onUpdated = renderEdit({ ...EDIT_PACKAGE, orientation: 'LWH|WLH' })
  const user = userEvent.setup()
  const save = screen.getByRole('button', { name: 'Lưu thay đổi' })
  await vi.waitFor(() => expect(save).toBeEnabled())
  await user.click(save)
  expect(await screen.findByText(/Hướng đặt chỉ để trống, hoặc ghi các số 0–5/)).toBeInTheDocument()
  expect(backend.calls.some((call) => call.method === 'PUT')).toBe(false)
  expect(onUpdated).not.toHaveBeenCalled()
})

test('every number field says its allowed range, and nothing is sent while one is out of range', async () => {
  const backend = stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  renderEdit()
  const user = userEvent.setup()
  const typeInto = async (name: string, value: string) => { await user.clear(spin(name)); await user.type(spin(name), value) }
  await typeInto('Dài', '1600')
  await typeInto('Tải trên tối đa', '50001')
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

  expect(await screen.findByText('Nhập số lớn hơn 0 và tối đa 1.500 cm.')).toBeInTheDocument()
  expect(screen.getByText('Nhập số từ 0 đến 50.000.')).toBeInTheDocument()
  expect(backend.calls.some((call) => call.method === 'PUT')).toBe(false)
})

test('a range the server still refuses is told with the app sentence, never the raw server text', async () => {
  stubBackend({
    'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { status: 400, body: { success: false, code: 'VALIDATION_ERROR', message: 'maxTopLoadKg must be <= 50000 (raw)' } },
  })
  renderEdit()
  const user = userEvent.setup()
  const save = screen.getByRole('button', { name: 'Lưu thay đổi' })
  await vi.waitFor(() => expect(save).toBeEnabled())
  await user.click(save)
  expect(await screen.findByText('Dữ liệu chưa hợp lệ, kiểm tra lại các ô.')).toBeInTheDocument()
  expect(screen.queryByText(/raw/)).not.toBeInTheDocument()
})

