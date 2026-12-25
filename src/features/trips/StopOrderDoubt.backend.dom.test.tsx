import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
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

test('đã lưu mà danh sách phương án đọc lại lỗi: nói đã chốt thì nói luôn phương án cũ đã lỗi thời', async () => {
  const server = fakeTripServer({ status: 'PLANNED', routed: true, loadPlan: true, confirm: () => {
    server.state.order = [12, 31, 27]
    server.state.loadPlan = false
    server.state.plansUnreadable = true
    throw new TypeError('Failed to fetch')
  } })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  await user.click(await screen.findByRole('button', { name: 'Chốt thứ tự mới' }))
  expect(await panel().findByText(/đọc lại chuyến thì thứ tự này đã được chốt/, {}, SLOW)).toBeInTheDocument()
  expect(panel().getByText(/Phương án xếp hàng cũ đã lỗi thời/)).toBeInTheDocument()
})

test('chưa đọc được danh sách phương án lúc gửi, đọc lại thì chuyến không có phương án nào: không nói phương án lỗi thời', async () => {
  const server = fakeTripServer({ status: 'PLANNED', confirm: () => {
    server.state.order = [12, 31, 27]
    server.state.plansUnreadable = false
    throw new TypeError('Failed to fetch')
  } })
  server.state.plansUnreadable = true
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  await user.click(await screen.findByRole('button', { name: 'Chốt thứ tự mới' }))
  expect(await panel().findByText(/đọc lại chuyến thì thứ tự này đã được chốt/, {}, SLOW)).toBeInTheDocument()
  await waitFor(() => expect(server.calls.filter((call) => call.path === '/api/trips/5/load-plans').length).toBeGreaterThan(1), SLOW)
  expect(panel().queryByText(/Phương án xếp hàng cũ đã lỗi thời/)).toBeNull()
})

test.each([
  ['trùng thứ tự vừa gửi', [12, 31, 27], ['Điểm 1', 'Điểm 3', 'Điểm 2']],
  ['vẫn là thứ tự cũ', [31, 12, 27], ['Điểm 3', 'Điểm 1', 'Điểm 2']],
])('kho vừa bắt đầu soạn hàng, thứ tự đọc lại %s: không nói đã chốt, không bảo bấm chốt lần nữa', async (_, order, names) => {
  const server = fakeTripServer({ confirm: () => {
    server.state.order = order
    server.state.status = 'LOADING'
    throw new TypeError('Failed to fetch')
  } })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  expect(await panel().findByText(/không còn sửa được vì kho đã bắt đầu soạn hàng/, {}, SLOW)).toHaveTextContent(LOST)
  expect(panel().queryByText(/thứ tự này đã được chốt|bấm "Chốt thứ tự"/)).toBeNull()
  expect(screen.queryByRole('button', { name: 'Chốt thứ tự' })).toBeNull()
  expect(stopNames()).toStrictEqual(names)
  expect(server.sent(CONFIRM)).toHaveLength(1)
})

/** Chuyến không còn khối thứ tự (đã huỷ, xe đã rời kho): câu nói vì sao nằm ngay dưới tiêu đề sơ đồ tuyến. */
test.each([
  ['vừa bị huỷ', 'CANCELLED', /chuyến đã bị huỷ, nên thứ tự điểm giao không còn sửa được/],
  ['đã rời kho', 'IN_TRANSIT', /thứ tự điểm giao của chuyến không còn sửa được/],
])('mất trả lời, đọc lại thì chuyến %s, thứ tự lại trùng: nói vì sao không sửa được nữa, không nói đã chốt', async (_, status, message) => {
  const server = fakeTripServer({ confirm: () => {
    server.state.order = [12, 31, 27]
    server.state.status = status
    throw new TypeError('Failed to fetch')
  } })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  expect(await route().findByText(message, {}, SLOW)).toHaveTextContent(LOST)
  expect(screen.queryByText(/đã được chốt|Đã chốt|kho đã bắt đầu soạn/)).toBeNull()
  expect(route().queryByRole('button', { name: /Đọc lại chuyến|Chốt thứ tự/ })).toBeNull()
  expect(server.sent(CONFIRM)).toHaveLength(1)
})

test('mất trả lời, đọc lại thì người dùng không còn quyền sửa: nói không còn sửa được, không đổ cho kho', async () => {
  const server = fakeTripServer({ confirm: () => {
    role.current = 'companyManager'
    server.state.order = [27, 31, 12]
    throw new TypeError('Failed to fetch')
  } })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  expect(await panel().findByText(/thứ tự điểm giao của chuyến không còn sửa được/, {}, SLOW)).toHaveTextContent(LOST)
  expect(screen.queryByText(/kho đã bắt đầu soạn|đã được chốt/)).toBeNull()
  expect(stopNames()).toStrictEqual(['Điểm 2', 'Điểm 3', 'Điểm 1'])
  expect(server.sent(CONFIRM)).toHaveLength(1)
})

test.each([
  ['vừa bị huỷ', 'CANCELLED', 'Chưa chốt được thứ tự: chuyến đã bị huỷ.'],
  ['đã rời kho', 'IN_TRANSIT', 'Chuyến đã sang pha vận hành, không sửa được nữa.'],
])('máy chủ từ chối vì chuyến %s: lý do vẫn hiện khi khối thứ tự không còn', async (_, status, message) => {
  const server = fakeTripServer({ confirm: () => { server.state.status = status; return undefined } })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Thứ tự điểm giao' })).toBeNull(), SLOW)
  expect(route().getByRole('alert')).toHaveTextContent(message)
  expect(stopNames()).toStrictEqual(['Điểm 3', 'Điểm 1', 'Điểm 2'])
  expect(server.sent(CONFIRM)).toHaveLength(1)
})

test('chuyến Nháp mà chưa đọc được danh sách phương án: coi như có phương án, hỏi trước khi chốt thứ tự mới', async () => {
  const server = fakeTripServer()
  server.state.plansUnreadable = true
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  const dialog = within(await screen.findByRole('dialog', { name: 'Đổi thứ tự điểm giao?' }, SLOW))
  expect(server.sent(CONFIRM)).toHaveLength(0)
  await user.click(dialog.getByRole('button', { name: 'Chốt thứ tự mới' }))
  expect(await screen.findByText('Đã chốt thứ tự 3 điểm giao', {}, SLOW)).toBeInTheDocument()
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

test('mất mạng lúc tính lại giờ đến và đọc lại chuyến cũng lỗi: nói là chưa biết; đọc lại được rồi mới nói vẫn chưa có giờ đến', async () => {
  const server = fakeTripServer({ status: 'PLANNED', confirm: () => {
    server.state.unreadable = true
    throw new TypeError('Failed to fetch')
  } })
  const user = openTrip()
  await user.click(await button('Tính lại giờ đến'))
  expect(await panel().findByText(/chưa biết đã có giờ đến hay chưa/, {}, SLOW)).toHaveTextContent(LOST)
  expect(panel().queryByText(/đọc lại chuyến thì/)).toBeNull()

  server.state.unreadable = false
  await user.click(await button('Đọc lại chuyến'))
  expect(await panel().findByText(/đọc lại chuyến thì vẫn chưa có giờ đến/, {}, SLOW)).toBeInTheDocument()
  expect(panel().queryByText(/chưa biết/)).toBeNull()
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
