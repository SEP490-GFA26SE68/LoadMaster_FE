import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { toast, Toaster } from 'sonner'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Permission } from '@/features/auth/permissions'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope } from '@/test/fake-backend'
import { fakeTripServer } from '@/test/fake-trip-server'
import type { Role } from '@/types/user'
import { BackendTripDetailPage } from './BackendTripDetailPage'

/**
 * Lệnh chốt thứ tự không có câu trả lời (hết giờ chờ, mất mạng, cổng 502 / 503 / 504): lệnh có thể đã chạy xong ở máy chủ, nên màn đọc
 * lại chuyến rồi nói đúng điều đọc được, và không bao giờ tự gửi lại. Cùng tệp: phương án lỗi thời theo đúng cờ của máy chủ.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))
const role = vi.hoisted(() => ({ current: 'dispatcher' }))
vi.mock('@/features/auth/useCan', async () => {
  const { can } = await import('@/features/auth/permissions')
  return { useCan: () => (permission: Permission) => can(role.current as Role, permission) }
})

const SLOW = { timeout: 8000 }
const CONFIRM = '/api/trips/5/confirm-stop-order'

beforeEach(() => {
  role.current = 'dispatcher'
  connectApiAuth(() => Promise.resolve('token-1'))
})
// sonner giữ toast ngoài cây React: không bỏ thì test sau thấy toast của test trước
afterEach(() => {
  toast.dismiss()
  vi.unstubAllGlobals()
})

function openTrip() {
  const router = createMemoryRouter([{ path: '/chuyen/:tripId', element: <BackendTripDetailPage /> }, { path: '*', element: <p>Màn khác</p> }], { initialEntries: ['/chuyen/5'] })
  render(
    <I18nProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
        <Toaster />
      </QueryClientProvider>
    </I18nProvider>,
  )
  return userEvent.setup()
}

const route = () => within(screen.getByRole('region', { name: 'Sơ đồ tuyến' }))
const panel = () => within(screen.getByRole('region', { name: 'Thứ tự điểm giao' }))
const stopItems = () => within(route().getByRole('list', { name: /^Kho xuất phát rồi/ })).getAllByRole('listitem').slice(1)
const stopNames = () => stopItems().map((item) => item.querySelector('.line-clamp-2')?.textContent)
const button = (name: string) => screen.findByRole('button', { name }, SLOW)

/** Máy chủ nhận lệnh rồi mới đứt: thứ tự đã lưu, chỉ câu trả lời là không tới. */
const LOST = 'Chưa nhận được trả lời của máy chủ'

test.each([
  ['mất mạng', () => { throw new TypeError('Failed to fetch') }],
  ['cổng trả 504', () => ({ status: 504, body: {} })],
])('%s sau khi máy chủ đã lưu: đọc lại chuyến rồi nói đã chốt, không báo lỗi, không gửi lại', async (_, answer) => {
  const server = fakeTripServer({
    confirm: () => {
      server.state.order = [12, 31, 27]
      server.state.status = 'PLANNED'
      return answer()
    },
  })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  expect(await panel().findByText(/đọc lại chuyến thì thứ tự này đã được chốt/, {}, SLOW)).toHaveTextContent(LOST)
  expect(panel().getByText('Đã chốt')).toBeInTheDocument()
  expect(panel().queryByRole('alert')).toBeNull()
  expect(panel().queryByText(/Thứ tự mới chưa lưu/)).toBeNull()
  expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 3', 'Điểm 2'])
  expect(server.sent(CONFIRM)).toHaveLength(1)
})

test('mất mạng trước khi lệnh tới máy chủ: nói chưa chốt, giữ bản nháp; có mạng lại thì bấm chốt được', async () => {
  let online = false
  const server = fakeTripServer({ confirm: () => { if (!online) throw new TypeError('Failed to fetch'); return undefined } })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  expect(await panel().findByText(/đọc lại chuyến thì thứ tự này chưa được chốt/, {}, SLOW)).toHaveTextContent(LOST)
  expect(screen.queryByText('Đã chốt thứ tự 3 điểm giao')).toBeNull()
  expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 3', 'Điểm 2'])
  expect(server.sent(CONFIRM)).toHaveLength(1)

  online = true
  await user.click(await button('Chốt thứ tự'))
  expect(await screen.findByText('Đã chốt thứ tự 3 điểm giao', {}, SLOW)).toBeInTheDocument()
  expect(panel().queryByText(new RegExp(LOST))).toBeNull()
  expect(server.state.order).toStrictEqual([12, 31, 27])
})

test('đọc lại chuyến cũng lỗi: nói là chưa biết; "Đọc lại chuyến" thấy lệnh chạy xong muộn thì nói đã chốt và phương án cũ lỗi thời', async () => {
  const server = fakeTripServer({ status: 'PLANNED', routed: true, loadPlan: true, confirm: () => {
    server.state.unreadable = true
    throw new TypeError('Failed to fetch')
  } })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  await user.click(await screen.findByRole('button', { name: 'Chốt thứ tự mới' }))
  expect(await panel().findByText(/chưa biết thứ tự này đã được chốt hay chưa/, {}, SLOW)).toHaveTextContent(LOST)

  server.state.unreadable = false
  server.state.order = [12, 31, 27]
  server.state.loadPlan = false
  await user.click(await button('Đọc lại chuyến'))
  expect(await panel().findByText(/đọc lại chuyến thì thứ tự này đã được chốt/, {}, SLOW)).toBeInTheDocument()
  expect(await panel().findByText(/Phương án xếp hàng cũ đã lỗi thời/, {}, SLOW)).toBeInTheDocument()
  expect(server.sent(CONFIRM)).toHaveLength(1)
})

test('mất mạng lúc tính lại giờ đến: thứ tự vẫn là đã chốt, chỉ nói là chưa có giờ đến', async () => {
  const server = fakeTripServer({ status: 'PLANNED', confirm: () => { throw new TypeError('Failed to fetch') } })
  const user = openTrip()
  await user.click(await button('Tính lại giờ đến'))
  expect(await panel().findByText(/đọc lại chuyến thì vẫn chưa có giờ đến/, {}, SLOW)).toHaveTextContent(LOST)
  expect(panel().getByText('Đã chốt')).toBeInTheDocument()
  expect(panel().queryByText(/chưa được chốt/)).toBeNull()
  expect(server.sent(CONFIRM)).toHaveLength(1)
})

/** Câu trả lời của máy chủ khi thứ tự không đổi mà phương án xếp hàng vẫn thành lỗi thời (chuyến đã đổi điểm từ trước). */
const STALED = (routeAvailable: boolean) => ({ body: envelope({
  tripId: 5, status: 'PLANNED', orderChanged: false, loadPlansMarkedStale: true, routeAvailable, warnings: routeAvailable ? [] : ['ROUTE_SERVICE_UNAVAILABLE'],
  stops: [31, 12, 27].map((stopId, index) => ({ stopId, stopSequence: index + 1, plannedArrival: null })),
}) })

test('chốt đúng thứ tự đang lưu mà máy chủ báo phương án lỗi thời: vẫn nói phương án lỗi thời', async () => {
  fakeTripServer({ loadPlan: true, confirm: () => STALED(true) })
  const user = openTrip()
  await user.click(await button('Chốt thứ tự'))
  expect(await screen.findByText('Đã chốt thứ tự 3 điểm giao', {}, SLOW)).toBeInTheDocument()
  expect(screen.getByText('Phương án xếp hàng cũ đã lỗi thời. Tối ưu xếp hàng lại rồi duyệt lại.')).toBeInTheDocument()
})

test.each([[true, 'Đã tính lại giờ đến dự kiến'], [false, 'Chưa tính được giờ đến. Thứ tự giao vẫn giữ nguyên.']])(
  '"Tính lại giờ đến" (có tuyến: %s) mà máy chủ báo phương án lỗi thời: nói cả hai điều', async (routeAvailable, message) => {
    fakeTripServer({ status: 'PLANNED', loadPlan: true, confirm: () => STALED(routeAvailable) })
    const user = openTrip()
    await user.click(await button('Tính lại giờ đến'))
    expect(await screen.findByText(message, {}, SLOW)).toBeInTheDocument()
    expect(screen.getByText('Phương án xếp hàng cũ đã lỗi thời. Tối ưu xếp hàng lại rồi duyệt lại.')).toBeInTheDocument()
  },
)
