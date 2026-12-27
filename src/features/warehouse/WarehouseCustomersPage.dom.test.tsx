import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { StrictMode } from 'react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { useRequirementsQuery } from '@/features/requirements/backend/useRequirementsQuery'
import { connectApiAuth } from '@/lib/api-client'
import { stubBackend } from '@/test/fake-backend'
import { WarehouseCustomersPage } from './WarehouseCustomersPage'
vi.mock('@/lib/backend-config', () => ({
  backendConfig:{authSource:'mock',apiUrl:'http://be.test',features:new Set(['trips']),keycloak:{url:'',realm:'',clientId:''}},
  usesBackend:(feature:string)=>feature==='trips',
}))
beforeEach(() => {
  sessionStorage.removeItem('loadmaster.ngon-ngu')
  connectApiAuth(() => Promise.resolve('fixture-token'))
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
test('customer page owns a focusable vertical scroll region; expansion does not create per-card scrollers',async()=>{
  connectApiAuth(()=>Promise.resolve('fixture-token'))
  const rows=Array.from({length:36},(_,i)=>({
    id:i+1,customerId:i+1,customerName:'Fixture '+(i+1),companyId:1,destination:'Fixture',
    deadline:'2099-12-31T17:00:00',priority:'NORMAL',status:'PENDING',
    expectedPackageCount:4,receivedPackageCount:3,packageIds:[],tripId:null,createdAt:'2026-11-11T08:00:00',
  }))
  const {calls}=stubBackend({'GET /api/delivery-requirements':{body:{success:true,data:rows,last:true,totalPages:1}}})
  renderPage()
  const last=await screen.findByRole('button',{name:/Fixture 36/})
  const main=screen.getByRole('main')
  expect(main).toHaveClass('min-h-0','overflow-y-auto')
  expect(main).toHaveAttribute('tabindex','0')
  expect(main).toHaveAccessibleName('Khách hàng gửi hàng')
  await userEvent.click(last)
  expect(last).toHaveAttribute('aria-expanded','true')
  expect(screen.getByText('Yêu cầu giao #36')).toBeInTheDocument()
  await userEvent.click(last)
  expect(last).toHaveAttribute('aria-expanded','false')
  expect(calls.every(call=>call.method==='GET')).toBe(true)
})


const REQUIREMENT = {
  id: 41, customerId: 1, customerName: 'Fixture customer', companyId: 1, destination: 'Fixture destination',
  deadline: '2099-12-31T17:00:00', priority: 'NORMAL', status: 'PENDING',
  expectedPackageCount: 4, receivedPackageCount: 3, packageIds: [], tripId: null, createdAt: '2026-11-11T08:00:00',
}
const list = (rows = [REQUIREMENT]) => ({ success: true, data: rows, page: 0, size: 100,
  totalElements: rows.length, totalPages: 1, last: true })
const createClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })

function SharedListReader() {
  useRequirementsQuery()
  return null
}

function pageTree(client: QueryClient, { visible = true, shared = false } = {}) {
  return <StrictMode><I18nProvider><QueryClientProvider client={client}>
    <LanguageSwitch />
    {visible ? <WarehouseCustomersPage /> : null}
    {shared ? <SharedListReader /> : null}
  </QueryClientProvider></I18nProvider></StrictMode>
}

function renderPage(client = createClient(), options = {}) {
  return { client, ...render(pageTree(client, options)) }
}

test('Strict Mode sends exactly one identical page=0 size=100 GET', async () => {
  const { calls } = stubBackend({ 'GET /api/delivery-requirements': { body: list() } })
  renderPage()
  await screen.findByRole('button', { name: /Fixture customer/ })
  expect(calls.map(({ method, path, query }) => ({ method, path, query }))).toEqual([
    { method: 'GET', path: '/api/delivery-requirements', query: { page: '0', size: '100' } },
  ])
})

test('locale change and accordion expansion do not refetch unchanged data', async () => {
  const { calls } = stubBackend({ 'GET /api/delivery-requirements': { body: list() } })
  renderPage()
  await userEvent.click(await screen.findByRole('button', { name: /Fixture customer/ }))
  await userEvent.click(screen.getByRole('button', { name: /EN English/ }))
  await screen.findByRole('heading', { name: 'Shipping customers' })
  expect(screen.getByText('Delivery requirement #41')).toBeInTheDocument()
  expect(calls).toHaveLength(1)
})

test('a second list reader shares the pending request rather than loading it again', async () => {
  const { calls } = stubBackend({ 'GET /api/delivery-requirements': { body: list() } })
  renderPage(createClient(), { shared: true })
  await screen.findByRole('button', { name: /Fixture customer/ })
  expect(calls).toHaveLength(1)
})

test('requirements invalidation and explicit refresh each fetch and show fresh data once', async () => {
  let name = 'Fixture customer'
  const { calls } = stubBackend({ 'GET /api/delivery-requirements': () => ({ body: list([{ ...REQUIREMENT, customerName: name }]) }) })
  const { client } = renderPage()
  await screen.findByRole('button', { name: /Fixture customer/ })
  name = 'After mutation'
  await act(async () => { await client.invalidateQueries({ queryKey: ['requirements'] }) })
  await screen.findByRole('button', { name: /After mutation/ })
  expect(calls).toHaveLength(2)
  name = 'After refresh'
  await act(async () => { await client.refetchQueries({ queryKey: ['requirements', 'list'] }) })
  await screen.findByRole('button', { name: /After refresh/ })
  expect(calls).toHaveLength(3)
})

test('a real revisit refetches completed data instead of keeping a stale cached list', async () => {
  let name = 'Fixture customer'
  const { calls } = stubBackend({ 'GET /api/delivery-requirements': () => ({ body: list([{ ...REQUIREMENT, customerName: name }]) }) })
  const client = createClient()
  const { rerender } = renderPage(client)
  await screen.findByRole('button', { name: /Fixture customer/ })
  rerender(pageTree(client, { visible: false }))
  name = 'Updated while away'
  rerender(pageTree(client))
  await screen.findByRole('button', { name: /Updated while away/ })
  expect(calls).toHaveLength(2)
})

test('remount while a GET is pending reuses it, and its result still reaches the active page', async () => {
  let finish = () => {}
  const pending = new Promise<void>((resolve) => { finish = resolve })
  const fetchMock = vi.fn(async () => { await pending; return Response.json(list()) })
  vi.stubGlobal('fetch', fetchMock)
  const client = createClient()
  const { rerender } = renderPage(client)
  try {
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    rerender(pageTree(client, { visible: false }))
    rerender(pageTree(client))
  } finally {
    finish()
  }
  await screen.findByRole('button', { name: /Fixture customer/ })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('empty data keeps the existing empty-state message', async () => {
  stubBackend({ 'GET /api/delivery-requirements': { body: list([]) } })
  renderPage()
  await screen.findByText('Ch\u01b0a c\u00f3 kh\u00e1ch h\u00e0ng n\u00e0o c\u00f3 y\u00eau c\u1ea7u giao.')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('403 remains an error and does not expose the raw backend message', async () => {
  const { calls } = stubBackend({ 'GET /api/delivery-requirements': { status: 403,
    body: { success: false, code: 'FORBIDDEN', message: 'PRIVATE_FIXTURE_MESSAGE' } } })
  renderPage()
  expect(await screen.findByRole('alert')).not.toHaveTextContent('PRIVATE_FIXTURE_MESSAGE')
  expect(calls.every((call) => call.method === 'GET')).toBe(true)
})

test('màn nằm trong khung chung: tiêu đề trên dải trời, lỗi tải có Lumo và nút thử lại', async () => {
  let ok = false
  stubBackend({ 'GET /api/delivery-requirements': () => ok ? { body: list() } : { status: 500, body: { success: false } } })
  renderPage()
  const alert = await screen.findByRole('alert')
  expect(screen.getByRole('heading', { level: 1, name: 'Khách hàng gửi hàng' }).closest('header')).toHaveClass('sky')
  ok = true
  await userEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByRole('button', { name: /Fixture customer/ })).toBeInTheDocument()
})

test('mỗi khách nói ngay số kiện đã nhận trên tổng dự kiến, không phải mở ra', async () => {
  stubBackend({ 'GET /api/delivery-requirements': { body: list([REQUIREMENT, { ...REQUIREMENT, id: 42, expectedPackageCount: 6, receivedPackageCount: 1 }]) } })
  renderPage()
  expect(await screen.findByRole('button', { name: /Fixture customer/ })).toHaveTextContent('2 yêu cầu giao · Đã nhận 4 / 10 kiện')
})

test('trạng thái yêu cầu dùng chữ của màn Yêu cầu giao, không bao giờ hiện mã thô', async () => {
  stubBackend({ 'GET /api/delivery-requirements': { body: list([{ ...REQUIREMENT, status: 'DELIVERED' }]) } })
  renderPage()
  await userEvent.click(await screen.findByRole('button', { name: /Fixture customer/ }))
  expect(screen.getByText('Đã giao')).toBeInTheDocument()
  expect(screen.queryByText('DELIVERED')).not.toBeInTheDocument()
})
