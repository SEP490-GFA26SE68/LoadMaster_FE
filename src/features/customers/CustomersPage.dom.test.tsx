import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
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
  fireEvent.change(within(dialog).getByLabelText('Tên khách hàng'), { target: { value: 'New Customer' } })
  fireEvent.change(within(dialog).getByLabelText('Số điện thoại liên hệ'), { target: { value: '0901234567' } })
  fireEvent.change(within(dialog).getByLabelText('Địa chỉ khách hàng'), { target: { value: 'New address' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu khách hàng' }))
  expect(await screen.findByText('New Customer')).toBeInTheDocument()
  expect(calls.find(call => call.method === 'POST')?.body).toEqual({ name: 'New Customer', contactPhone: '0901234567', address: 'New address' })
  fireEvent.click(screen.getByRole('button', { name: 'Chỉnh sửa khách hàng: New Customer' }))
  const edit = await screen.findByRole('dialog')
  fireEvent.change(within(edit).getByLabelText('Địa chỉ khách hàng'), { target: { value: 'Updated address' } })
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
