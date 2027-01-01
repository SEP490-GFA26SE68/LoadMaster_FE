import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { toast } from 'sonner'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { CustomersPage } from './CustomersPage'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (name: string) => name === 'trips',
}))
beforeEach(() => { sessionStorage.clear(); connectApiAuth(() => Promise.resolve('synthetic-token')) })
afterEach(() => vi.unstubAllGlobals())

test('Manager lists, searches, creates and edits customers without a delete action', async () => {
  const calls: { method: string; path: string; body: unknown; search: string | null }[] = []
  let customer = { id: 1, companyId: 1, name: 'Demo Customer', contactPhone: '0901234567', address: 'Demo address' }
  vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input)
    const method = init?.method ?? 'GET'
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ method, path: url.pathname, body, search: url.searchParams.get('search') })
    if (method !== 'GET') customer = { ...customer, ...body }
    return new Response(JSON.stringify(method === 'GET'
      ? { success: true, data: [customer], page: 0, size: 25, totalElements: 1, totalPages: 1, last: true }
      : { success: true, data: customer }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const view = render(<I18nProvider><QueryClientProvider client={client}><MemoryRouter><CustomersPage /></MemoryRouter></QueryClientProvider></I18nProvider>)
  expect(await screen.findByText('Demo Customer')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /xoá|xóa|delete/i })).not.toBeInTheDocument()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Demo' } })
  await waitFor(() => expect(calls.some(call => call.search === 'Demo')).toBe(true))
  fireEvent.click(screen.getByRole('button', { name: 'Thêm khách hàng' }))
  const dialog = await screen.findByRole('dialog')
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Tên khách hàng' }), { target: { value: 'New Customer' } })
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Số điện thoại liên hệ' }), { target: { value: '0901234567' } })
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Địa chỉ khách hàng' }), { target: { value: 'New address' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu khách hàng' }))
  expect(await screen.findByText('New Customer')).toBeInTheDocument()
  expect(calls.find(call => call.method === 'POST')?.body).toEqual({ name: 'New Customer', contactPhone: '0901234567', address: 'New address' })
  fireEvent.click(screen.getByRole('button', { name: 'Chỉnh sửa khách hàng: New Customer' }))
  const edit = await screen.findByRole('dialog')
  fireEvent.change(within(edit).getByRole('textbox', { name: 'Địa chỉ khách hàng' }), { target: { value: 'Updated address' } })
  fireEvent.click(within(edit).getByRole('button', { name: 'Lưu khách hàng' }))
  expect(await screen.findByText('Updated address')).toBeInTheDocument()
  expect(calls.find(call => call.method === 'PUT')).toMatchObject({ path: '/api/customers/1', body: { address: 'Updated address' } })
  expect(calls.every(call => call.method !== 'DELETE')).toBe(true)
  expect(calls.filter(call => call.method !== 'GET')).toHaveLength(2)
  view.unmount()
  client.clear()
})

test('bảng khách hàng theo mẫu thẻ bảng chung: ô tìm có lề, tiêu đề cột nền bảng, nút sửa dồn phải', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ success: true, data: [{ id: 1, companyId: 1, name: 'Demo Customer', contactPhone: '0901234567', address: 'Demo address' }], page: 0, size: 25, totalElements: 1, totalPages: 1, last: true })))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<I18nProvider><QueryClientProvider client={client}><MemoryRouter><CustomersPage /></MemoryRouter></QueryClientProvider></I18nProvider>)
  await screen.findByText('Demo Customer')
  expect(screen.getByRole('columnheader', { name: 'Tên khách hàng' })).toHaveClass('bg-table-head')
  expect(screen.getByRole('columnheader', { name: 'Thao tác' })).toHaveClass('text-right')
  expect(screen.getByRole('searchbox').closest('.px-4')).not.toBeNull()
})

const page = (data: unknown[]) => Response.json({ success: true, data, page: 0, size: 25, totalElements: data.length, totalPages: 1, last: true })

function renderCustomers(customers: unknown[]) {
  const writes: unknown[] = []
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if ((init?.method ?? 'GET') === 'GET') return page(customers)
    writes.push(JSON.parse(String(init?.body)))
    return Response.json({ success: true, data: { id: 2, companyId: 1, ...JSON.parse(String(init?.body)) } })
  }))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(<I18nProvider><QueryClientProvider client={client}><MemoryRouter><CustomersPage /></MemoryRouter></QueryClientProvider></I18nProvider>)
  return { writes }
}

test('thiếu thông tin thì lỗi nằm ngay dưới từng ô, không toast, không gửi; gõ lại thì lỗi của ô đó mất', async () => {
  const user = userEvent.setup()
  const toastError = vi.spyOn(toast, 'error')
  const { writes } = renderCustomers([{ id: 1, companyId: 1, name: 'Demo Customer', contactPhone: '0901234567', address: 'Demo address' }])
  await screen.findByText('Demo Customer')
  await user.click(screen.getByRole('button', { name: 'Thêm khách hàng' }))
  const dialog = within(await screen.findByRole('dialog'))
  await user.type(dialog.getByRole('textbox', { name: 'Địa chỉ khách hàng' }), '   ')
  await user.click(dialog.getByRole('button', { name: 'Lưu khách hàng' }))

  const name = dialog.getByRole('textbox', { name: 'Tên khách hàng' })
  await waitFor(() => expect(name).toHaveAccessibleDescription('Nhập tên khách hàng'))
  expect(dialog.getByRole('textbox', { name: 'Số điện thoại liên hệ' })).toHaveAccessibleDescription('Nhập số điện thoại liên hệ')
  expect(dialog.getByRole('textbox', { name: 'Địa chỉ khách hàng' })).toHaveAccessibleDescription('Nhập địa chỉ khách hàng')
  expect(name).toHaveFocus()
  expect(toastError).not.toHaveBeenCalled()
  expect(writes).toHaveLength(0)

  await user.type(name, 'Vải Thành Đạt')
  await waitFor(() => expect(name).toHaveAccessibleDescription(''))
  await user.type(dialog.getByRole('textbox', { name: 'Số điện thoại liên hệ' }), ' 0901234567 ')
  // Enter ở ô cuối là lưu, chữ gửi đi đã bỏ khoảng trắng thừa
  await user.type(dialog.getByRole('textbox', { name: 'Địa chỉ khách hàng' }), 'KCN Sóng Thần{Enter}')
  await waitFor(() => expect(writes).toStrictEqual([{ name: 'Vải Thành Đạt', contactPhone: '0901234567', address: 'KCN Sóng Thần' }]))
})

test('chưa có khách hàng nào thì trạng thái rỗng có nút thêm mở đúng form', async () => {
  const user = userEvent.setup()
  renderCustomers([])
  await screen.findByText('Chưa có khách hàng')
  const [, inEmptyState] = screen.getAllByRole('button', { name: 'Thêm khách hàng' })
  await user.click(inEmptyState!)
  expect(await screen.findByRole('dialog', { name: 'Thêm khách hàng' })).toBeInTheDocument()
})
