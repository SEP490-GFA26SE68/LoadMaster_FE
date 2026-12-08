import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'
import { PackageFormDialog } from './PackageFormDialog'
import type { CargoPackage } from './packages-api'

/**
 * Sửa kiện khi `packages` nối backend: `PUT /api/packages/{id}` không cần yêu cầu giao (ô đó chỉ có ở form thêm kiện), giữ nguyên đơn của
 * kiện (máy chủ gán lại `orderId` theo thân gửi), và máy chủ từ chối thì form nói ra thay vì im lặng.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['packages', 'trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'packages' || feature === 'trips',
}))

const PACKAGE_DTO = {
  id: 5, orderId: 42, packageTypeId: null, deliveryRequirementId: 7, customerName: null, receivedPackageCount: null, expectedPackageCount: null,
  packageCode: 'LB-0005', trackingBarcode: null, qrToken: 'qr-5', actualLength: 60, actualWidth: 40, actualHeight: 30, actualWeightKg: 12.5,
  handlingClass: 'STANDARD', destination: '12 Lê Lợi, Quận 1', status: 'PENDING', flag: null, isPinned: false, packageName: 'Tủ lạnh', note: null,
  orientation: null, uprightOnly: null, fragilityLevel: null, stackable: null, maxTopLoadKg: null, maxLayers: null, minSupportRatio: null,
  priority: null, mustLoad: null, packingGroup: null,
}

const EDIT_PACKAGE: CargoPackage = {
  id: '5', orderId: '42', packageTypeId: undefined, deliveryRequirementId: '7', customerName: null, receivedPackageCount: null,
  expectedPackageCount: null, packageCode: 'LB-0005', trackingBarcode: null, qrToken: 'qr-5', lengthCm: 60, widthCm: 40, heightCm: 30,
  weightKg: 12.5, handlingClass: 'STANDARD', destination: '12 Lê Lợi, Quận 1', status: 'PENDING', flag: null, isPinned: false,
  packageName: 'Tủ lạnh', note: null, orientation: null, uprightOnly: null, fragilityLevel: null, stackable: null, maxTopLoadKg: null,
  maxLayers: null, minSupportRatio: null, priority: null, mustLoad: null, packingGroup: null, topLoadCapacityKgM2: null,
}

const NO_TYPES = { success: true, data: [], page: 0, size: 100, totalElements: 0, totalPages: 0, last: true }

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderEdit(
  onUpdated = vi.fn(),
  editPackage: CargoPackage = EDIT_PACKAGE,
  extras: { editBatch?: boolean; onBatchUpdated?: ReturnType<typeof vi.fn> } = {},
) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <PackageFormDialog
          editPackage={editPackage}
          editBatch={extras.editBatch}
          onClose={vi.fn()}
          onDone={vi.fn()}
          onUpdated={onUpdated}
          onBatchUpdated={extras.onBatchUpdated}
        />
      </I18nProvider>
    </QueryClientProvider>,
  )
  return onUpdated
}

test('sửa kiện: gửi PUT không kèm yêu cầu giao, giữ đơn của kiện', async () => {
  const backend = stubBackend({
    'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { body: envelope({ ...PACKAGE_DTO, packageName: 'Tủ lạnh lớn' }) },
  })
  const onUpdated = renderEdit()
  const user = userEvent.setup()

  const name = screen.getByRole('textbox', { name: 'Tên kiện' })
  await user.clear(name)
  await user.type(name, 'Tủ lạnh lớn')
  const save = screen.getByRole('button', { name: 'Lưu thay đổi' })
  await vi.waitFor(() => expect(save).toBeEnabled())
  await user.click(save)

  await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledOnce())
  expect(onUpdated.mock.calls[0]?.[0]).toMatchObject({ id: '5', packageName: 'Tủ lạnh lớn' })
  const put = backend.calls.find((call) => call.method === 'PUT')
  expect(put?.path).toBe('/api/packages/5')
  expect(put?.body).toMatchObject({ orderId: 42, packageName: 'Tủ lạnh lớn', quantity: 1, actualWeightKg: 12.5, uprightOnly: null, stackable: null, mustLoad: null })
  expect(put?.body).not.toHaveProperty('deliveryRequirementId')
  expect(put?.body).not.toHaveProperty('clearFields')
})

test('sửa kiện: máy chủ từ chối thì form hiện câu lỗi, không báo xong', async () => {
  stubBackend({
    'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { status: 409, body: { success: false, code: 'PACKAGE_FLAGGED', message: 'flagged' } },
  })
  const onUpdated = renderEdit()
  const user = userEvent.setup()

  const save = screen.getByRole('button', { name: 'Lưu thay đổi' })
  await vi.waitFor(() => expect(save).toBeEnabled())
  await user.click(save)

  expect(await screen.findByText(/gỡ cờ/)).toBeInTheDocument()
  expect(onUpdated).not.toHaveBeenCalled()
})

test('sức chịu nén riêng của kiện: gửi số đã nhập, đọc lại BigDecimal dạng chuỗi', async () => {
  const backend = stubBackend({
    'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { body: envelope({ ...PACKAGE_DTO, topLoadCapacityKgM2: '350.50' }) },
  })
  const onUpdated = renderEdit()
  const user = userEvent.setup()

  const sigma = screen.getByRole('spinbutton', { name: 'Sức chịu nén mặt trên riêng của kiện' })
  expect(sigma).toHaveValue(null)
  await user.type(sigma, '350.5')
  const save = screen.getByRole('button', { name: 'Lưu thay đổi' })
  await vi.waitFor(() => expect(save).toBeEnabled())
  await user.click(save)

  await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledOnce())
  expect(backend.calls.find((call) => call.method === 'PUT')?.body).toMatchObject({ topLoadCapacityKgM2: 350.5 })
  expect(onUpdated.mock.calls[0]?.[0]).toMatchObject({ topLoadCapacityKgM2: 350.5 })
})

test('saved sigma can be explicitly cleared without another request', async () => {
  const backend = stubBackend({ 'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { body: envelope({ ...PACKAGE_DTO, topLoadCapacityKgM2: null }) } })
  const onUpdated = renderEdit(vi.fn(), { ...EDIT_PACKAGE, topLoadCapacityKgM2: 420 })
  const user = userEvent.setup()
  const sigma = screen.getByRole('spinbutton', { name: 'Sức chịu nén mặt trên riêng của kiện' })
  expect(sigma).toHaveValue(420)
  await user.clear(sigma)
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
  await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledOnce())
  expect(backend.calls.filter(call => call.method === 'PUT')).toHaveLength(1)
  expect(backend.calls.find(call => call.method === 'PUT')?.body).toMatchObject({ topLoadCapacityKgM2: null, clearFields: ['topLoadCapacityKgM2'] })
})

for (const code of ['PACKAGE_CODE_ALREADY_EXISTS', 'IMPORT_DUPLICATE_GENERATED_CODE']) {
  test(`duplicate ${code}: inline error, focus, retained values and no successful close`, async () => {
    const backend = stubBackend({
      'GET /api/package-types': { body: NO_TYPES },
      'PUT /api/packages/5': { status: 409, body: { success: false, code } },
    })
    const onUpdated = renderEdit()
    const user = userEvent.setup()
    const save = screen.getByRole('button', { name: 'Lưu thay đổi' })
    await vi.waitFor(() => expect(save).toBeEnabled())
    await user.click(save)
    const input = screen.getByRole('textbox', { name: 'Mã kiện của bên gửi' })
    await vi.waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'))
    await vi.waitFor(() => expect(input).toHaveFocus())
    expect(input).toHaveValue('LB-0005')
    expect(screen.getByRole('textbox', { name: 'Tên kiện' })).toHaveValue('Tủ lạnh')
    expect(onUpdated).not.toHaveBeenCalled()
    expect(backend.calls.filter((call) => call.method === 'PUT')).toHaveLength(1)
    expect(screen.queryByText(/Máy chủ không nhận thao tác/)).not.toBeInTheDocument()
  })
}
test('invalid local fields focus inside modal and never send a mutation', async () => {
  const backend = stubBackend({ 'GET /api/package-types': { body: NO_TYPES } })
  renderEdit()
  const user = userEvent.setup()
  const input = screen.getByRole('textbox', { name: 'Mã kiện của bên gửi' })
  await user.clear(input)
  const save = screen.getByRole('button', { name: 'Lưu thay đổi' })
  await vi.waitFor(() => expect(save).toBeEnabled())
  await user.click(save)
  await vi.waitFor(() => expect(input).toHaveFocus())
  expect(input).toHaveAttribute('aria-invalid', 'true')
  expect(backend.calls.some((call) => call.method === 'PUT')).toBe(false)
  expect(screen.getByRole('combobox', { name: 'Mức dễ vỡ' })).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Độ ưu tiên' })).toBeInTheDocument()
})

const REQUIREMENT = { id: 7, companyId: 1, customerId: 1, customerName: 'Test sender', destination: 'Test warehouse',
  destinationLat: null, destinationLng: null, deadline: '2027-01-01T12:00:00', priority: 'NORMAL', status: 'PENDING',
  expectedPackageCount: 30, receivedPackageCount: 0, packageIds: [], note: null, tripId: null, tripCode: null,
  createdBy: 1, createdAt: '2026-12-01T12:00:00' }

for (const outcome of ['duplicate', 'success'] as const) {
  test(`create batch ${outcome}: one POST, correct field feedback and entered values retained on failure`, async () => {
    const backend = stubBackend({
      'GET /api/package-types': { body: NO_TYPES },
      'GET /api/delivery-requirements': { body: { ...NO_TYPES, data: [REQUIREMENT], totalElements: 1, totalPages: 1 } },
      'POST /api/packages/batch': outcome === 'duplicate'
        ? { status: 400, body: { success: false, code: 'IMPORT_DUPLICATE_GENERATED_CODE' } }
        : { status: 201, body: envelope([PACKAGE_DTO, { ...PACKAGE_DTO, id: 6 }]) },
    })
    const onDone = vi.fn()
    const onClose = vi.fn()
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider><PackageFormDialog onDone={onDone} onClose={onClose} /></I18nProvider>
    </QueryClientProvider>)
    const user = userEvent.setup()
    const submit = screen.getByRole('button', { name: 'Thêm kiện' })
    await vi.waitFor(() => expect(submit).toBeEnabled())
    await user.click(screen.getByRole('combobox', { name: /Yêu cầu giao/ }))
    await user.click(await screen.findByRole('option', { name: /#7/ }))
    const code = screen.getByRole('textbox', { name: 'Mã kiện của bên gửi' })
    await user.type(code, 'NEW-BOX')
    // Labels are the production translations, including dimensions.
    for (const label of ['Dài', 'Rộng', 'Cao']) {
      await user.type(screen.getByRole('spinbutton', { name: label }), '10')
    }
    const quantity = screen.getByRole('spinbutton', { name: 'Số lượng kiện' })
    await user.clear(quantity)
    await user.type(quantity, '2')
    await user.click(submit)
    await vi.waitFor(() => expect(backend.calls.filter((call) => call.method === 'POST')).toHaveLength(1))
    expect(backend.calls.find((call) => call.method === 'POST')?.body).toMatchObject({ packageCode: 'NEW-BOX', quantity: 2, deliveryRequirementId: 7 })
    if (outcome === 'duplicate') {
      await vi.waitFor(() => expect(code).toHaveAttribute('aria-invalid', 'true'))
      expect(code).toHaveValue('NEW-BOX')
      expect(onDone).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    } else await vi.waitFor(() => expect(onDone).toHaveBeenCalledOnce())
  })
}

test('Backend validation metadata is mapped to the known field without displaying raw messages', async () => {
  stubBackend({ 'GET /api/package-types': { body: NO_TYPES }, 'PUT /api/packages/5': {
    status: 400, body: { success: false, code: 'VALIDATION_ERROR', errors: { field: 'actualWeightKg', validation: 'Digits' }, message: 'RAW_DETAIL_NOT_FOR_UI' },
  } })
  renderEdit()
  const user = userEvent.setup()
  const save = screen.getByRole('button', { name: 'Lưu thay đổi' })
  await vi.waitFor(() => expect(save).toBeEnabled())
  await user.click(save)
  await vi.waitFor(() => expect(screen.getByRole('spinbutton', { name: 'Khối lượng' })).toHaveAttribute('aria-invalid', 'true'))
  expect(screen.queryByText('RAW_DETAIL_NOT_FOR_UI')).not.toBeInTheDocument()
})

test.each([['Có', true], ['Không', false], ['Chưa cấu hình', null]] as const)('stackable explicit %s serializes accurately', async (label, value) => {
  const backend = stubBackend({ 'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { body: envelope({ ...PACKAGE_DTO, stackable: value }) } })
  const onUpdated = renderEdit(vi.fn(), { ...EDIT_PACKAGE, stackable: true })
  const user = userEvent.setup()
  const select = screen.getByRole('combobox', { name: 'Cho phép xếp chồng' })
  await user.click(select)
  await user.keyboard('{ArrowDown}')
  await user.click(await screen.findByRole('option', { name: label }))
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
  await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledOnce())
  expect(backend.calls.find(call => call.method === 'PUT')?.body).toMatchObject({ stackable: value })
  if (value === null) expect(backend.calls.find(call => call.method === 'PUT')?.body).toHaveProperty('clearFields', ['stackable'])
  else expect(backend.calls.find(call => call.method === 'PUT')?.body).not.toHaveProperty('clearFields')
})

test.each(['LHW,WLH', '1,2'])('orientation %s displays the same profile checkboxes and blank clears without an array', async (orientation) => {
  const backend = stubBackend({ 'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/5': { body: envelope({ ...PACKAGE_DTO, orientation: null }) } })
  const done = renderEdit(vi.fn(), { ...EDIT_PACKAGE, orientation })
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: /^1, 2/ }))
  const first = screen.getByRole('checkbox', { name: 'Hướng 1L × H × W' })
  const second = screen.getByRole('checkbox', { name: 'Hướng 2W × L × H' })
  expect(first).toBeChecked()
  expect(second).toBeChecked()
  expect(screen.getByRole('checkbox', { name: 'Hướng 0L × W × H' })).not.toBeChecked()
  await user.click(first)
  await user.click(second)
  await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
  await vi.waitFor(() => expect(done).toHaveBeenCalledOnce())
  expect(backend.calls.find(call => call.method === 'PUT')?.body).toMatchObject({ orientation: null, clearFields: ['orientation'] })
})

test('sửa đồng loại: PUT source-group theo mã gốc, khóa ô mã kiện, giữ nút sửa từng kiện riêng', async () => {
  const backend = stubBackend({
    'GET /api/package-types': { body: NO_TYPES },
    'PUT /api/packages/source-group': {
      body: envelope({
        sourcePackageCode: 'LB',
        updatedCount: 3,
        skippedCount: 0,
        updated: [{ ...PACKAGE_DTO, packageCode: 'LB-001', sourcePackageCode: 'LB', sourceGroupSize: 3 }],
      }),
    },
  })
  const onBatchUpdated = vi.fn()
  renderEdit(vi.fn(), { ...EDIT_PACKAGE, packageCode: 'LB-001', sourcePackageCode: 'LB', sourceGroupSize: 3 }, {
    editBatch: true,
    onBatchUpdated,
  })
  const user = userEvent.setup()

  expect(screen.getByRole('heading', { name: 'Sửa đồng loại' })).toBeInTheDocument()
  const code = screen.getByRole('textbox', { name: 'Mã kiện của bên gửi' })
  expect(code).toHaveValue('LB')
  expect(code).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Lưu thay đổi' })).not.toBeInTheDocument()

  const save = screen.getByRole('button', { name: 'Lưu đồng loại' })
  await vi.waitFor(() => expect(save).toBeEnabled())
  await user.click(save)

  await vi.waitFor(() => expect(onBatchUpdated).toHaveBeenCalledOnce())
  expect(onBatchUpdated.mock.calls[0]?.[0]).toMatchObject({ sourcePackageCode: 'LB', updatedCount: 3, skippedCount: 0 })
  const put = backend.calls.find((call) => call.method === 'PUT')
  expect(put?.path).toBe('/api/packages/source-group')
  expect(put?.query).toEqual({ sourcePackageCode: 'LB' })
  expect(put?.body).toMatchObject({ packageName: 'Tủ lạnh', actualWeightKg: 12.5 })
})
