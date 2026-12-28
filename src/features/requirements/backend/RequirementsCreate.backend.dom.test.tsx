import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { toast } from 'sonner'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { connectApiAuth } from '@/lib/api-client'
import { getMockDb } from '@/lib/mock-db'
import { envelope, stubBackend } from '@/test/fake-backend'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { RequirementsPage } from './RequirementsPage'
import { REQUIREMENT_SERVER_SUPPORT } from './requirements-capabilities'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['trips', 'companies']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips' || feature === 'companies',
}))
const saved = {
  id: 741, companyId: 1, customerId: 12, customerName: 'Khách fixture', destination: 'Địa chỉ máy chủ',
  destinationLat: null, destinationLng: null, deadline: '2099-12-31T17:00:00', priority: 'NORMAL',
  status: 'PENDING', expectedPackageCount: 3, receivedPackageCount: 0, packageIds: [],
  tripId: null, tripCode: null, createdBy: 8, createdAt: '2026-11-11T08:00:00', note: null,
}
const list = (data: unknown[]) => ({ success: true, data, page: 0, size: 100, totalPages: 1, totalElements: data.length, last: true })
const customers = { body: list([{ id: 12, companyId: 1, name: 'Khách fixture', contactPhone: '', address: '' }]) }
beforeEach(() => { connectApiAuth(() => Promise.resolve('fixture-token')); vi.clearAllMocks() })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

function mount(role: Role = 'dispatcher') {
  signedInAs(role)
  return render(<I18nProvider><AuthProvider><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
    <MemoryRouter><RequirementsPage /></MemoryRouter>
  </QueryClientProvider></AuthProvider></I18nProvider>)
}
async function open() {
  await userEvent.click(await screen.findByRole('button', { name: 'Tạo yêu cầu giao' }))
  return within(await screen.findByRole('dialog', { name: 'Tạo yêu cầu giao' }))
}
const xlsx = () => new File(['xlsx'], 'yeu-cau-giao-test.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
const preview = {
  expectedPackageCount: 3,
  destinations: [{ stopName: 'Kho A', address: 'Địa chỉ máy chủ', packageCount: 3 }],
  packages: [{
    rowIndex: 2, customerPackageCode: 'KH-001', packageName: 'Thùng',
    lengthCm: 40, widthCm: 30, heightCm: 20, weightKg: 5, quantity: 3,
    stopName: 'Kho A', address: 'Địa chỉ máy chủ', note: null,
  }],
}
async function uploadExcel(dialog: ReturnType<typeof within>) {
  await userEvent.upload(dialog.getByLabelText('Chọn tệp .xlsx'), xlsx())
  expect(await dialog.findByText('Điểm giao trong file')).toBeInTheDocument()
}
async function fill() {
  const dialog = await open()
  await userEvent.click(await dialog.findByRole('combobox', { name: 'Khách hàng / Chủ hàng' }))
  await userEvent.click(await screen.findByRole('option', { name: 'Khách fixture' }))
  await uploadExcel(dialog)
  fireEvent.change(dialog.getByLabelText(/^Hạn giao/), { target: { value: '2099-12-31' } })
  return dialog
}
test.each([{ data: [] }, { data: [saved] }])('Dispatcher can open existing form with empty/nonempty list %j', async ({ data }) => {
  stubBackend({ 'GET /api/delivery-requirements': { body: list(data) }, 'GET /api/customers': customers })
  mount()
  const dialog = await open()
  expect(dialog.getByText('Chọn file Excel đúng mẫu để hiện kiện, kích thước và điểm giao.')).toBeInTheDocument()
  expect(dialog.getByRole('button', { name: 'Tạo yêu cầu' })).toBeDisabled()
  expect(dialog.queryByLabelText(/^Số kiện dự kiến/)).not.toBeInTheDocument()
  expect(dialog.queryByRole('textbox', { name: 'Tên điểm đến' })).not.toBeInTheDocument()
  expect(dialog.queryByRole('group', { name: 'Kiện hàng' })).not.toBeInTheDocument()
  expect(REQUIREMENT_SERVER_SUPPORT).toEqual({ create: true, manage: true, unassign: true })
})
test('manager selects an active regional warehouse and sends only its id', async () => {
  const { calls } = stubBackend({
    'GET /api/delivery-requirements': { body: list([]) },
    'GET /api/customers': customers,
    'GET /api/company-warehouses': { body: envelope([
      { id: 4, warehouseName: 'Kho Nha Trang', isActive: true, region: 'II' },
      { id: 5, warehouseName: 'Kho đóng', isActive: false, region: 'I' },
      { id: 6, warehouseName: 'Kho trống', isActive: true, region: null },
    ]) },
    'POST /api/delivery-requirements/excel/preview': { body: envelope(preview) },
    'POST /api/delivery-requirements/excel': { status: 201, body: envelope(saved) },
  })
  const creates = () => calls.filter(c => c.method === 'POST' && c.path !== '/api/delivery-requirements/excel/preview')
  mount('companyManager')
  const dialog = await fill()
  const origin = await dialog.findByRole('combobox', { name: 'Kho xuất phát' })
  expect(origin).toBeRequired()
  await userEvent.click(dialog.getByRole('button', { name: 'Tạo yêu cầu' }))
  expect(await dialog.findByText('Vui lòng chọn kho xuất phát')).toBeInTheDocument()
  expect(creates()).toHaveLength(0)
  await userEvent.click(origin)
  expect(screen.queryByRole('option', { name: /Kho đóng|Kho trống/ })).toBeNull()
  await userEvent.click(await screen.findByRole('option', { name: /Kho Nha Trang.*Vùng II/ }))
  await userEvent.click(dialog.getByRole('button', { name: 'Tạo yêu cầu' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  // Tạo yêu cầu đi qua file Excel: mã kho nằm trong form gửi kèm file, không gửi vùng
  expect(creates().map(c => c.path)).toEqual(['/api/delivery-requirements/excel'])
  const form = creates()[0]?.form
  expect(form?.get('originWarehouseId')).toBe('4')
  expect(form?.get('customerId')).toBe('12')
  expect(form?.has('region')).toBe(false)
})

test('manager cannot submit without an active warehouse with a region', async () => {
  const { calls } = stubBackend({
    'GET /api/delivery-requirements': { body: list([]) }, 'GET /api/customers': customers,
    'GET /api/company-warehouses': { body: envelope([]) },
  })
  mount('companyManager')
  const dialog = await open()
  expect(await dialog.findByText(/Chưa có kho đang hoạt động được gán vùng/)).toBeInTheDocument()
  expect(dialog.getByRole('button', { name: 'Tạo yêu cầu' })).toBeDisabled()
  expect(calls.every(c => c.method === 'GET')).toBe(true)
})
test('invalid form does not POST and shows field validation', async () => {
  const { calls } = stubBackend({
    'GET /api/delivery-requirements': { body: list([]) },
    'GET /api/customers': customers,
    'POST /api/delivery-requirements/excel/preview': { body: envelope(preview) },
  })
  mount()
  const dialog = await open()
  expect(dialog.getByRole('button', { name: 'Tạo yêu cầu' })).toBeDisabled()
  expect(dialog.getByText('Chọn file Excel đúng mẫu để hiện kiện, kích thước và điểm giao.')).toBeInTheDocument()
  await uploadExcel(dialog)
  await userEvent.click(dialog.getByRole('button', { name: 'Tạo yêu cầu' }))
  expect((await dialog.findAllByText('Vui lòng chọn khách hàng')).length).toBeGreaterThan(0)
  expect(calls.some(c => c.path === '/api/delivery-requirements/excel' && c.method === 'POST')).toBe(false)
})
test('wrong Excel template stays blocked and never creates', async () => {
  const { calls } = stubBackend({
    'GET /api/delivery-requirements': { body: list([]) },
    'GET /api/customers': customers,
    'POST /api/delivery-requirements/excel/preview': {
      status: 400,
      body: { success: false, code: 'INVALID_INPUT', message: 'File không đúng mẫu Excel LoadMaster. Tải mẫu, điền mã kiện, kích thước (cm), khối lượng (kg), số lượng và điểm giao.' },
    },
  })
  mount()
  const dialog = await open()
  await userEvent.upload(dialog.getByLabelText('Chọn tệp .xlsx'), xlsx())
  await waitFor(() => expect(toast.error).toHaveBeenCalled())
  expect(dialog.getByRole('button', { name: 'Tạo yêu cầu' })).toBeDisabled()
  expect(dialog.getByText('Chọn file Excel đúng mẫu để hiện kiện, kích thước và điểm giao.')).toBeInTheDocument()
  expect(calls.some(c => c.path === '/api/delivery-requirements/excel' && c.method === 'POST')).toBe(false)
})
test('valid submit uses server contract, refetches server row, closes and never writes mock DB', async () => {
  let created = false
  const mockCreate = vi.spyOn(getMockDb(), 'createDeliveryRequirement')
  const { calls } = stubBackend({
    'GET /api/delivery-requirements': () => ({ body: list(created ? [saved] : []) }),
    'GET /api/customers': customers,
    'POST /api/delivery-requirements/excel/preview': { body: envelope(preview) },
    'POST /api/delivery-requirements/excel': () => { created = true; return { status: 201, body: envelope(saved) } },
  })
  mount()
  const dialog = await fill()
  await userEvent.click(dialog.getByRole('button', { name: 'Tạo yêu cầu' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(await screen.findByRole('button', { name:/^Xem chi tiết yêu cầu 741:/ })).toBeInTheDocument()
  const createCalls = calls.filter(c => c.path === '/api/delivery-requirements/excel' && c.method === 'POST')
  expect(createCalls).toHaveLength(1)
  expect(createCalls[0]?.form?.get('customerId')).toBe('12')
  expect(createCalls[0]?.form?.get('priority')).toBe('NORMAL')
  expect(createCalls[0]?.form?.get('file')).toBeInstanceOf(File)
  expect(String(createCalls[0]?.form?.get('deadline'))).toMatch(/^2099-12-31T/)
  expect(calls.filter(c => c.path === '/api/delivery-requirements' && c.method === 'GET').length).toBeGreaterThan(1)
  expect(mockCreate).not.toHaveBeenCalled()
  expect(toast.success).toHaveBeenCalled()
})
test('server rejection keeps entered fields and error; no success or fake row', async () => {
  const { calls } = stubBackend({
    'GET /api/delivery-requirements': { body: list([]) }, 'GET /api/customers': customers,
    'POST /api/delivery-requirements/excel/preview': { body: envelope(preview) },
    'POST /api/delivery-requirements/excel': { status: 403, body: { success: false, message: 'Fixture denied', code: 'FORBIDDEN' } },
  })
  mount()
  const dialog = await fill()
  await userEvent.click(dialog.getByRole('button', { name: 'Tạo yêu cầu' }))
  expect(await dialog.findByRole('alert')).toBeInTheDocument()
  expect(dialog.getByDisplayValue('Địa chỉ máy chủ')).toBeInTheDocument()
  expect(toast.success).not.toHaveBeenCalled()
  expect(calls.filter(c => c.path === '/api/delivery-requirements/excel' && c.method === 'POST')).toHaveLength(1)
})
test('two synchronous submits make only one POST while pending', async () => {
  const { calls } = stubBackend({
    'GET /api/delivery-requirements': { body: list([]) }, 'GET /api/customers': customers,
    'POST /api/delivery-requirements/excel/preview': { body: envelope(preview) },
    'POST /api/delivery-requirements/excel': { body: envelope(saved) },
  })
  const fetchFixture = globalThis.fetch
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const response = await fetchFixture(input, init)
    if (init?.method === 'POST' && String(input).includes('/api/delivery-requirements/excel') && !String(input).includes('/preview')) await pending
    return response
  })
  mount()
  const dialog = await fill()
  const submit = dialog.getByRole('button', { name: 'Tạo yêu cầu' })
  fireEvent.submit(submit.closest('form')!)
  fireEvent.submit(submit.closest('form')!)
  await waitFor(() => expect(calls.filter(c => c.path === '/api/delivery-requirements/excel' && c.method === 'POST')).toHaveLength(1))
  expect(submit).toBeDisabled()
  release()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(calls.filter(c => c.path === '/api/delivery-requirements/excel' && c.method === 'POST')).toHaveLength(1)
})

test('Excel preview lists every destination and paginates packages 10 per page', async () => {
  const packages = Array.from({ length: 12 }, (_, i) => ({
    rowIndex: i + 2,
    customerPackageCode: `KH-${String(i + 1).padStart(3, '0')}`,
    packageName: `Kiện ${i + 1}`,
    lengthCm: 40, widthCm: 30, heightCm: 20, weightKg: 5, quantity: 1,
    stopName: i < 4 ? 'LOTTE Mart Đà Nẵng' : i < 8 ? 'AEON Tân Phú' : 'Vincom Q9',
    address: i < 4 ? '6 Nại Nam, Đà Nẵng' : i < 8 ? '30 Bờ Bao Tân Thắng, Tân Phú' : '161 Xa lộ Hà Nội, Q9',
    note: null,
  }))
  stubBackend({
    'GET /api/delivery-requirements': { body: list([]) },
    'GET /api/customers': customers,
    'POST /api/delivery-requirements/excel/preview': {
      body: envelope({
        expectedPackageCount: 12,
        destinations: [
          { stopName: 'LOTTE Mart Đà Nẵng', address: '6 Nại Nam, Đà Nẵng', packageCount: 4 },
          { stopName: 'AEON Tân Phú', address: '30 Bờ Bao Tân Thắng, Tân Phú', packageCount: 4 },
          { stopName: 'Vincom Q9', address: '161 Xa lộ Hà Nội, Q9', packageCount: 4 },
        ],
        packages,
      }),
    },
  })
  mount()
  const dialog = await open()
  await userEvent.upload(
    dialog.getByLabelText('Chọn tệp .xlsx'),
    new File(['xlsx'], 'yeu-cau-giao-test.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
  )
  expect(dialog.queryByText('Không còn kiện nào ở kho kiện chưa thuộc yêu cầu. Chỉ kiện ở trạng thái "Đã nhập", không mang cờ, mới đưa vào yêu cầu được.')).not.toBeInTheDocument()
  expect(dialog.queryByText('Có thể để trống: kho nhập kiện kèm yêu cầu khi tiếp nhận hàng.')).not.toBeInTheDocument()
  expect(await dialog.findByText('Điểm giao trong file')).toBeInTheDocument()
  expect(dialog.getByText('Điểm giao 1 · 4 kiện')).toBeInTheDocument()
  expect(dialog.getByDisplayValue('LOTTE Mart Đà Nẵng')).toBeInTheDocument()
  expect(dialog.queryByDisplayValue('AEON Tân Phú')).not.toBeInTheDocument()
  expect(dialog.getByRole('button', { name: 'Điểm giao 1' })).toBeInTheDocument()
  expect(dialog.getByRole('button', { name: 'Điểm giao 2' })).toBeInTheDocument()
  expect(dialog.getByRole('button', { name: 'Điểm giao 3' })).toBeInTheDocument()
  expect(dialog.getByLabelText(/^Số kiện dự kiến/)).toHaveValue(12)
  expect(dialog.getByLabelText(/^Số kiện dự kiến/)).toHaveAttribute('readonly')
  expect(dialog.getAllByText('Toạ độ điểm đến')).toHaveLength(1)
  expect(dialog.getAllByLabelText(/^Hạn giao/)).toHaveLength(1)
  fireEvent.change(dialog.getByLabelText(/^Hạn giao/), { target: { value: '2099-12-31' } })
  expect(dialog.getByRole('button', { name: 'Điểm giao 1' })).toHaveClass('bg-success')
  await userEvent.click(dialog.getByRole('button', { name: 'Điểm giao 2' }))
  expect(dialog.getByText('Điểm giao 2 · 4 kiện')).toBeInTheDocument()
  expect(dialog.getByDisplayValue('AEON Tân Phú')).toBeInTheDocument()
  expect(dialog.getByDisplayValue('30 Bờ Bao Tân Thắng, Tân Phú')).toBeInTheDocument()
  await userEvent.click(dialog.getByRole('button', { name: 'Điểm giao 3' }))
  expect(dialog.getByDisplayValue('Vincom Q9')).toBeInTheDocument()
  await userEvent.click(dialog.getByRole('button', { name: 'Điểm giao 1' }))
  expect(dialog.getByDisplayValue('LOTTE Mart Đà Nẵng')).toBeInTheDocument()
  expect(dialog.getByLabelText(/^Hạn giao/)).toHaveValue('31/12/2099')
  const table = dialog.getByRole('table', { name: 'Kiện trong file' })
  expect(within(table).getAllByRole('row')).toHaveLength(11)
  expect(dialog.getByText('1–10 / 12')).toBeInTheDocument()
  await userEvent.click(dialog.getByRole('button', { name: 'Trang sau' }))
  expect(dialog.getByText('11–12 / 12')).toBeInTheDocument()
  expect(within(table).getAllByRole('row')).toHaveLength(3)
})

test('Dispatcher retains merged edit/delete support for an unassigned pending requirement; viewing never writes', async () => {
  const { calls } = stubBackend({ 'GET /api/delivery-requirements': { body: list([saved]) }, 'GET /api/customers': customers })
  mount()
  await userEvent.click(await screen.findByRole('button', { name: 'Thao tác với yêu cầu 741' }))
  const menu = within(await screen.findByRole('menu'))
  expect(menu.getByRole('menuitem', { name: 'Xoá yêu cầu' })).toBeInTheDocument()
  await userEvent.click(menu.getByRole('menuitem', { name: 'Sửa yêu cầu' }))
  const dialog = within(await screen.findByRole('dialog', { name: /^Sửa yêu cầu giao tới Khách fixture \(/ }))
  expect(dialog.getByLabelText(/^Địa chỉ/)).not.toHaveAttribute('readonly')
  expect(dialog.getByRole('button', { name: 'Lưu yêu cầu' })).toBeInTheDocument()
  expect(dialog.queryByRole('button', { name: 'Lưu hạn giao và ưu tiên' })).not.toBeInTheDocument()
  expect(dialog.queryByRole('button', { name: 'Gia hạn giao hàng' })).not.toBeInTheDocument()
  expect(calls.every(c => c.method === 'GET')).toBe(true)
})
