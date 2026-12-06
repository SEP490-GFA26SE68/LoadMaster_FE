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
  maxLayers: null, minSupportRatio: null, priority: null, mustLoad: null, packingGroup: null, topLoadCapacityKgM2: null,
}
const PACKAGE_DTO = {
  id: 5, orderId: 42, packageTypeId: null, deliveryRequirementId: 7, customerName: null, receivedPackageCount: null, expectedPackageCount: null,
  packageCode: 'LB-0005', trackingBarcode: null, qrToken: 'qr-5', actualLength: 60, actualWidth: 40, actualHeight: 30, actualWeightKg: 12.5,
  handlingClass: 'STANDARD', destination: '12 Lê Lợi, Quận 1', status: 'PENDING', flag: null, isPinned: false, packageName: 'Tủ lạnh', note: null,
  orientation: '0,2', uprightOnly: true, fragilityLevel: 3, stackable: true, maxTopLoadKg: 80, maxLayers: 8, minSupportRatio: 0.7,
  priority: null, mustLoad: null, packingGroup: null,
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

test('fills the rule fields with estimates and reasons, never saves on its own, and Save sends them', async () => {
  const backend = stubBackend({
    'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { body: envelope(PACKAGE_DTO) },
  })
  const onUpdated = renderEdit()
  const user = userEvent.setup()

  await choose(user, 'Bao bì', 'Carton 5 lớp')
  await choose(user, 'Hàng bên trong', 'Hàng dễ vỡ')
  await user.click(screen.getByRole('button', { name: 'Điền gợi ý' }))

  // Carton 5 lớp 60 × 40: σ McKee 826,59 kg/m², giảm một nửa vì dễ vỡ → 413,3; × 0,24 m² → 99 kg; 99 ÷ 12,5 → 7 + 1 = 8 tầng
  expect(spin('Sức chịu nén mặt trên riêng của kiện')).toHaveValue(413.3)
  expect(spin('Tải đặt phía trên tối đa')).toHaveValue(99)
  expect(spin('Số tầng tối đa')).toHaveValue(8)
  expect(spin('Mức dễ vỡ')).toHaveValue(3)
  expect(spin('Tỷ lệ đỡ đáy tối thiểu')).toHaveValue(0.7)
  expect(screen.getByRole('checkbox', { name: 'Giữ thẳng đứng' })).toBeChecked()
  expect(screen.getByRole('checkbox', { name: 'Cho phép xếp chồng' })).toBeChecked()
  expect(screen.getByText('Carton 5 lớp 60 × 40 × 30 cm → khoảng 99 kg đè lên được, đã giảm một nửa vì hàng dễ vỡ (ước tính)')).toBeInTheDocument()
  expect(screen.getByText('Đã điền gợi ý. Các số là ước tính — kiểm lại trước khi lưu.')).toBeInTheDocument()
  expect(backend.calls.some((call) => call.method === 'PUT')).toBe(false)

  // Sửa một ô thì lý do của ô đó thôi hiện
  await user.clear(spin('Tải đặt phía trên tối đa'))
  await user.type(spin('Tải đặt phía trên tối đa'), '80')
  expect(screen.queryByText(/khoảng 99 kg đè lên được/)).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
  await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledOnce())
  expect(backend.calls.find((call) => call.method === 'PUT')?.body).toMatchObject({
    orientation: '0,2', uprightOnly: true, fragilityLevel: 3, stackable: true, maxTopLoadKg: 80, maxLayers: 8, minSupportRatio: 0.7,
    topLoadCapacityKgM2: 413.3,
  })
})

test('turning stacking off after filling warns about the top load and layers without blocking', async () => {
  stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  renderEdit()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Điền gợi ý' }))
  await user.click(screen.getByRole('checkbox', { name: 'Cho phép xếp chồng' }))
  expect(screen.getByText('Không cho xếp chồng nhưng "Tải đặt phía trên tối đa" lớn hơn 0.')).toBeInTheDocument()
  expect(screen.getByText('Không cho xếp chồng nhưng "Số tầng tối đa" lớn hơn 1.')).toBeInTheDocument()
})

test('without dimensions the button is dimmed with the reason beside it', async () => {
  stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  renderEdit()
  const user = userEvent.setup()
  await user.clear(spin('Dài'))
  const fill = screen.getByRole('button', { name: 'Điền gợi ý' })
  expect(fill).toBeDisabled()
  expect(fill).toHaveAccessibleDescription('Nhập dài, rộng, cao và khối lượng của kiện trước khi điền gợi ý.')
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
  await typeInto('Mức dễ vỡ', '6')
  await typeInto('Độ ưu tiên', '0')
  await typeInto('Số tầng tối đa', '21')
  await typeInto('Tỷ lệ đỡ đáy tối thiểu', '1.5')
  await typeInto('Tải đặt phía trên tối đa', '50001')
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

  expect(await screen.findByText('Nhập số lớn hơn 0 và tối đa 1.500 cm.')).toBeInTheDocument()
  expect(screen.getByText('Nhập số nguyên từ 0 đến 5.')).toBeInTheDocument()
  expect(screen.getByText('Nhập số nguyên từ 1 đến 4.')).toBeInTheDocument()
  expect(screen.getByText('Nhập số nguyên từ 1 đến 20.')).toBeInTheDocument()
  expect(screen.getByText('Nhập số từ 0 đến 1.')).toBeInTheDocument()
  expect(screen.getByText('Nhập số từ 0 đến 50.000.')).toBeInTheDocument()
  expect(backend.calls.some((call) => call.method === 'PUT')).toBe(false)
})

test('a range the server still refuses is told with the app sentence, never the raw server text', async () => {
  stubBackend({
    'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { status: 400, body: { success: false, code: 'VALIDATION_ERROR', message: 'maxLayers must be <= 20 (raw)' } },
  })
  renderEdit()
  const user = userEvent.setup()
  const save = screen.getByRole('button', { name: 'Lưu thay đổi' })
  await vi.waitFor(() => expect(save).toBeEnabled())
  await user.click(save)
  expect(await screen.findByText('Dữ liệu chưa hợp lệ, kiểm tra lại các ô.')).toBeInTheDocument()
  expect(screen.queryByText(/raw/)).not.toBeInTheDocument()
})

test('stackable with σ or top load 0 warns that nothing can go on top; empty does not', async () => {
  stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  renderEdit()
  const user = userEvent.setup()
  const stackable = screen.getByRole('checkbox', { name: 'Cho phép xếp chồng' })
  if (!(stackable as HTMLInputElement).checked) await user.click(stackable)
  const warning = 'σ hoặc tải đặt phía trên bằng 0 nghĩa là kiện này không chịu được hàng đè lên, dù vẫn cho xếp chồng. Để trống nếu chưa biết số đo.'
  expect(screen.queryByText(warning)).not.toBeInTheDocument()
  const sigma = screen.getByRole('spinbutton', { name: 'Sức chịu nén mặt trên riêng của kiện' })
  await user.type(sigma, '0')
  expect(screen.getByText(warning)).toBeInTheDocument()
  await user.clear(sigma)
  expect(screen.queryByText(warning)).not.toBeInTheDocument()
  await user.type(screen.getByRole('spinbutton', { name: 'Tải đặt phía trên tối đa' }), '0')
  expect(screen.getByText(warning)).toBeInTheDocument()
})

test('turning "Stackable" off says nothing will be placed on top', async () => {
  stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  renderEdit()
  const note = 'Đang tắt: kiện sẽ không cho hàng nào đè lên.'
  const stackable = screen.getByRole('checkbox', { name: 'Cho phép xếp chồng' })
  expect(stackable).toBeChecked()
  expect(screen.queryByText(note)).not.toBeInTheDocument()
  await userEvent.setup().click(stackable)
  expect(screen.getByText(note)).toBeInTheDocument()
})
