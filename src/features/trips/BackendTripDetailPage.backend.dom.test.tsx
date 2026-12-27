import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Permission } from '@/features/auth/permissions'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { fakeTripServer } from '@/test/fake-trip-server'
import { BackendTripDetailPage } from './BackendTripDetailPage'

/** Bố cục Chi tiết chuyến máy chủ: mỗi điểm giao và mỗi số liệu một chỗ, thẻ chưa có gì để nói thì không đứng đó. */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))
vi.mock('@/features/auth/useCan', async () => {
  const { can } = await import('@/features/auth/permissions')
  return { useCan: () => (permission: Permission) => can('dispatcher', permission) }
})

beforeEach(() => connectApiAuth(() => Promise.resolve('token-1')))
afterEach(() => vi.unstubAllGlobals())

const SLOW = { timeout: 8000 }

async function openTrip() {
  const router = createMemoryRouter([{ path: '/chuyen/:tripId', element: <BackendTripDetailPage /> }, { path: '*', element: null }], { initialEntries: ['/chuyen/5'] })
  render(
    <I18nProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </I18nProvider>,
  )
  await screen.findByRole('region', { name: 'Sơ đồ tuyến' }, SLOW)
  return userEvent.setup()
}

const route = () => within(screen.getByRole('region', { name: 'Sơ đồ tuyến' }))

test('mỗi điểm giao hiện đúng một dòng, nằm trong thẻ sơ đồ tuyến', async () => {
  fakeTripServer()
  await openTrip()
  expect(screen.queryByRole('heading', { name: 'Danh sách điểm giao' })).toBeNull()
  for (const name of ['Điểm 1', 'Điểm 2', 'Điểm 3']) expect(screen.getAllByText(name)).toHaveLength(1)
})

test('thẻ "Hàng và xe" chỉ có điều dải tiêu đề chưa nói', async () => {
  fakeTripServer()
  await openTrip()
  const card = screen.getByRole('heading', { name: 'Hàng và xe' }).parentElement?.parentElement
  if (!card) throw new Error('Thiếu thẻ Hàng và xe')
  for (const label of ['Xe vận chuyển', 'Tài xế', 'Kho xuất phát']) expect(within(card).getByText(label)).toBeInTheDocument()
  expect(within(card).queryByText('Mã chuyến')).toBeNull()
  expect(within(card).queryByText('Giờ xuất phát')).toBeNull()
  expect(within(card).queryByText('Nháp')).toBeNull()
})

/** Mọi liên kết của màn dẫn tới Thiết lập tối ưu. */
const setupLinks = () => screen.queryAllByRole('link').filter((link) => link.getAttribute('href') === '/chuyen/TRIP-0005/toi-uu')

test.each([
  ['Nháp: chưa tối ưu được, việc kế là chốt thứ tự', { status: 'DRAFT' }, 0],
  ['Đã lập kế hoạch, chưa có phương án', { status: 'PLANNED' }, 1],
  ['Đã lập kế hoạch, đã có phương án', { status: 'PLANNED', loadPlan: true }, 1],
  ['Đang xếp hàng', { status: 'LOADING', loadPlan: true }, 0],
] as const)('lối vào Thiết lập tối ưu — %s', async (_, options, count) => {
  fakeTripServer(options)
  await openTrip()
  await waitFor(() => expect(setupLinks()).toHaveLength(count), SLOW)
  await screen.findByRole('heading', { name: 'Các lần tối ưu' })
  expect(setupLinks()).toHaveLength(count)
})

test('không đọc được phương án xếp hàng thì đầu màn vẫn có lối tối ưu', async () => {
  fakeTripServer({ status: 'PLANNED' }).state.plansUnreadable = true
  await openTrip()
  await waitFor(() => expect(setupLinks()).toHaveLength(1), SLOW)
})

test('chưa có đề xuất tuyến nào thì không có thẻ "Phương án tuyến"', async () => {
  fakeTripServer()
  await openTrip()
  await waitFor(() => expect(route().getByRole('button', { name: 'Tối ưu tuyến' })).toBeInTheDocument(), SLOW)
  expect(screen.queryByRole('heading', { name: 'Phương án tuyến' })).toBeNull()
})

test('chuyến có phương án xếp hàng thì phương án đứng trước sơ đồ tuyến', async () => {
  fakeTripServer({ loadPlan: true })
  await openTrip()
  const plan = await screen.findByRole('region', { name: 'Phương án xếp hàng' }, SLOW)
  const map = screen.getByRole('region', { name: 'Sơ đồ tuyến' })
  expect(plan.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0)
})
