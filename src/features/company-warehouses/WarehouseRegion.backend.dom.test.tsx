import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'

import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'

import { CompanyWarehouseFormDialog } from './CompanyWarehouseFormDialog'
import { CompanyWarehousesPage } from './CompanyWarehousesPage'

vi.mock('@/components/map/places-api', () => ({
  addressSearchAvailable: () => true,
  searchAddress: async () => [{ placeId: 'nt', name: 'Nha Trang', address: 'Nha Trang', region: '' }],
  resolveAddress: async () => ({ placeId: 'nt', name: 'Nha Trang', address: 'Kho Nha Trang', lat: 12.24, lng: 109.19 }),
}))
vi.mock('@/lib/backend-config', () => ({
  usesBackend: () => true,
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['companies']) },
}))
afterEach(() => vi.unstubAllGlobals())

const base = '/api/company-warehouses'
const preview = `POST ${base}/region-lookup`
const point = { latitude: 12.24, longitude: 109.19 }
const result = { region: 'II', monthly: 5080000, effectiveFrom: '2027-01-01', locality: 'Phường Nha Trang, Tỉnh Khánh Hòa' }
const warehouse = {
  id: 9, companyId: 2, warehouseName: 'A1', address: 'Kho Nha Trang', ...point,
  isActive: true, isDefault: false, createdAt: '', updatedAt: '', region: null,
}
const timeout = { timeout: 3500 }
const save = () => screen.getByRole('button', { name: 'Lưu kho' })
function mount(edit = false) {
  const close = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <CompanyWarehouseFormDialog open onOpenChange={close} warehouse={edit ? warehouse : null} />
      </I18nProvider>
    </QueryClientProvider>,
  )
  return close
}

test.each([false, true])('resolves from a place or stored coordinates without manual area fields (edit %s)', async edit => {
  const { calls } = stubBackend({
    [preview]: { body: envelope(result) },
    [edit ? `PUT ${base}/9` : `POST ${base}`]: { body: envelope({ ...warehouse, region: 'II' }) },
  })
  const close = mount(edit)
  const user = userEvent.setup()
  expect(screen.queryByRole('button', { name: 'Tra vùng' })).toBeNull()
  expect(screen.queryByLabelText(/Tỉnh.*thành|Phường.*xã/)).toBeNull()
  if (!edit) {
    fireEvent.change(screen.getByLabelText(/Tên kho/), { target: { value: 'A1' } })
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Nha Trang' } })
    const item = await screen.findByRole('option')
    expect(calls).toHaveLength(0)
    await user.click(item)
  }
  expect(await screen.findByText(/Vùng II.*5.080.000/, undefined, timeout)).toBeInTheDocument()
  expect(screen.getByLabelText(/Địa chỉ kho/)).toHaveValue('Kho Nha Trang')
  expect(calls[0]?.body).toEqual(point)
  await user.click(save())
  await waitFor(() => expect(close).toHaveBeenCalledWith(false))
  expect(calls[1]?.body).toEqual({ warehouseName: 'A1', address: 'Kho Nha Trang', ...point })
})

test('only looks up the latest complete point, suggests the locality and clears stale results', async () => {
  const { calls } = stubBackend({ [preview]: { body: envelope(result) } })
  mount()
  fireEvent.change(screen.getByLabelText('Vĩ độ'), { target: { value: '12,24' } })
  expect(save()).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Kinh độ'), { target: { value: '109' } })
  fireEvent.change(screen.getByLabelText('Kinh độ'), { target: { value: '109,19' } })
  await screen.findByText(/Vùng II.*5.080.000/, undefined, timeout)
  expect(calls.map(c => c.body)).toEqual([point])
  expect(screen.getByLabelText(/Địa chỉ kho/)).toHaveValue(result.locality)
  fireEvent.change(screen.getByLabelText('Kinh độ'), { target: { value: '' } })
  expect(screen.queryByText(/Vùng II.*5.080.000/)).toBeNull()
  expect(screen.getByLabelText(/Địa chỉ kho/)).toHaveValue('')
  expect(save()).toBeDisabled()
})

test('lists saved and unknown regions and blocks a preview that changes an existing region', async () => {
  stubBackend({
    [`GET ${base}`]: { body: envelope([warehouse, { ...warehouse, id: 10, warehouseName: 'A2', region: 'I' }]) },
    [preview]: { body: envelope(result) },
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider><CompanyWarehousesPage /></I18nProvider>
    </QueryClientProvider>,
  )
  expect(await screen.findByText('Vùng I')).toBeInTheDocument()
  expect(screen.getByText('Chưa xác định vùng')).toBeInTheDocument()
  const edits = screen.getAllByRole('button', { name: 'Chỉnh sửa kho' })
  await userEvent.setup().click(edits[1]!)
  expect(await screen.findByRole('alert', undefined, timeout)).toHaveTextContent(/khác vùng/)
  expect(save()).toBeDisabled()
})

test('blocks saving failed lookups and lets the manager retry the same point', async () => {
  let failed = true
  stubBackend({ [preview]: () => failed ? { status: 429, body: { success: false } } : { body: envelope(result) } })
  mount(true)
  expect(await screen.findByRole('alert', undefined, timeout)).toHaveTextContent(/Chưa xác định được vùng lương/)
  expect(save()).toBeDisabled()
  failed = false
  await userEvent.setup().click(screen.getByRole('button', { name: 'Thử lại' }))
  await screen.findByText(/Vùng II.*5.080.000/, undefined, timeout)
  expect(save()).toBeEnabled()
})

test('chỉ đánh dấu kho mặc định và điều còn thiếu, không khoe mục bình thường', async () => {
  stubBackend({
    [`GET ${base}`]: { body: envelope([
      { ...warehouse, warehouseName: 'Kho đủ', region: 'I', isDefault: true, isActive: true, latitude: 10, longitude: 106 },
      { ...warehouse, id: 10, warehouseName: 'Kho thiếu', region: null, isDefault: false, isActive: true, latitude: null, longitude: null },
    ]) },
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider><CompanyWarehousesPage /></I18nProvider>
    </QueryClientProvider>,
  )
  expect(await screen.findByText('Kho đủ')).toBeInTheDocument()
  expect(screen.getAllByText('Mặc định')).toHaveLength(1)
  expect(screen.getAllByText('Chưa có toạ độ')).toHaveLength(1)
  expect(screen.getAllByText('Chưa xác định vùng')).toHaveLength(1)
  expect(screen.queryByText('Đang hoạt động')).toBeNull()
})
