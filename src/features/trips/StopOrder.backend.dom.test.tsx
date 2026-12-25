import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { toast, Toaster } from 'sonner'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Permission } from '@/features/auth/permissions'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { fakeTripServer } from '@/test/fake-trip-server'
import type { Role } from '@/types/user'
import { BackendTripDetailPage } from './BackendTripDetailPage'

/**
 * Ba cách chọn thứ tự điểm giao ở Chi tiết chuyến nối máy chủ. Máy chủ giả nhớ trạng thái và trả lời đúng hợp đồng của
 * `confirm-stop-order`, nên mỗi test đi hết: bấm, gọi API nào, và màn sau khi đọc lại. Ba điểm nhập theo thứ tự 3, 1, 2.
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
const APPROVE = '/api/route-plans/70/approve'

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
const tripStatus = () => screen.getByRole('heading', { name: 'Thông tin vận hành' }).parentElement
/** Giờ đến trên từng điểm; `undefined` là điểm không có giờ nào. */
const arrivals = () => stopItems().map((item) => /Dự kiến đến (\d{2}:\d{2} \d{2}\/\d{2})/.exec(item.textContent)?.[1])

test('giữ thứ tự đã nhập bằng bàn phím: gửi đúng 3, 1, 2, chuyến thành Đã lập kế hoạch và có giờ đến, không tối ưu tuyến', async () => {
  const server = fakeTripServer()
  const user = openTrip()
  const confirm = await button('Chốt thứ tự')
  expect(panel().getByText('Chưa chốt')).toBeInTheDocument()
  expect(stopNames()).toStrictEqual(['Điểm 3', 'Điểm 1', 'Điểm 2'])
  expect(arrivals()).toStrictEqual([undefined, undefined, undefined])

  confirm.focus()
  await user.keyboard('{Enter}')
  expect(await screen.findByText('Đã chốt thứ tự 3 điểm giao', {}, SLOW)).toBeInTheDocument()
  expect(server.sent(CONFIRM)).toStrictEqual([{ stopIds: [31, 12, 27] }])
  await waitFor(() => expect(tripStatus()).toHaveTextContent('Đã lập kế hoạch'), SLOW)
  await waitFor(() => expect(arrivals()).toStrictEqual(['08:30 05/01', '09:00 05/01', '09:30 05/01']), SLOW)
  expect(stopNames()).toStrictEqual(['Điểm 3', 'Điểm 1', 'Điểm 2'])
  expect(panel().getByText('Đã chốt')).toBeInTheDocument()
  expect(await route().findByText('42,0 km · 1 giờ 30 phút', {}, SLOW)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Chốt thứ tự' })).toBeNull()
  expect(server.sent('/api/trips/5/optimize-route')).toStrictEqual([])
})

test('tự sắp lại bằng bàn phím: chưa chốt thì không gọi máy chủ, trả về được, chốt xong là đúng thứ tự đã sắp', async () => {
  const server = fakeTripServer()
  const user = openTrip()
  const earlier = await button('Đưa Điểm 1 lên trước')
  earlier.focus()
  await user.keyboard('{Enter}')
  expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 3', 'Điểm 2'])
  expect(panel().getByText('Chưa lưu')).toBeInTheDocument()

  await user.click(await button('Trả về thứ tự cũ'))
  expect(stopNames()).toStrictEqual(['Điểm 3', 'Điểm 1', 'Điểm 2'])
  expect(server.sent(CONFIRM)).toStrictEqual([])

  const later = await button('Đưa Điểm 3 ra sau')
  later.focus()
  await user.keyboard('{Enter}{Enter}')
  expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 2', 'Điểm 3'])
  const confirm = await button('Chốt thứ tự')
  confirm.focus()
  await user.keyboard('{Enter}')
  expect(await screen.findByText('Đã chốt thứ tự 3 điểm giao', {}, SLOW)).toBeInTheDocument()
  expect(server.sent(CONFIRM)).toStrictEqual([{ stopIds: [12, 27, 31] }])
  await waitFor(() => expect(arrivals()).toStrictEqual(['08:30 05/01', '09:00 05/01', '09:30 05/01']), SLOW)
  expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 2', 'Điểm 3'])
})

test('tối ưu tuyến chỉ sinh đề xuất; duyệt đề xuất đổi thứ tự thì so cũ với mới rồi mới gọi lệnh duyệt', async () => {
  const server = fakeTripServer({ proposals: [[12, 27, 31], [31, 12, 27], [27, 12, 31]] })
  const user = openTrip()
  const optimize = await button('Tối ưu tuyến')
  optimize.focus()
  await user.keyboard('{Enter}')
  expect(await screen.findAllByRole('button', { name: 'Duyệt phương án' }, SLOW)).toHaveLength(3)
  expect(server.sent('/api/trips/5/optimize-route')).toHaveLength(1)
  expect(stopNames()).toStrictEqual(['Điểm 3', 'Điểm 1', 'Điểm 2'])
  expect(panel().getByText('Chưa chốt')).toBeInTheDocument()

  const [first] = screen.getAllByRole('button', { name: 'Duyệt phương án' })
  await user.click(first!)
  const dialog = await screen.findByRole('dialog', { name: 'Tuyến A đổi thứ tự điểm giao' })
  const compared = within(dialog).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent))
  expect(compared).toStrictEqual([
    ['Điểm 3', 'Điểm 1Đổi chỗ, trước là điểm 2'],
    ['Điểm 1', 'Điểm 2Đổi chỗ, trước là điểm 3'],
    ['Điểm 2', 'Điểm 3Đổi chỗ, trước là điểm 1'],
  ])
  await user.click(within(dialog).getByRole('button', { name: 'Giữ thứ tự đang có' }))
  expect(server.sent(APPROVE)).toHaveLength(0)

  await user.click(screen.getAllByRole('button', { name: 'Duyệt phương án' })[0]!)
  await user.click(await screen.findByRole('button', { name: 'Duyệt tuyến A' }))
  expect(await screen.findByText('Đã duyệt phương án tuyến A', {}, SLOW)).toBeInTheDocument()
  expect(server.sent(APPROVE)).toHaveLength(1)
  await waitFor(() => expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 2', 'Điểm 3']), SLOW)
  await waitFor(() => expect(tripStatus()).toHaveTextContent('Đã lập kế hoạch'), SLOW)
  expect(server.sent(CONFIRM)).toStrictEqual([])
})

test('tuyến máy chủ tính cho thứ tự tự chốt không phải đề xuất: thẻ Phương án tuyến vẫn nói chưa có đề xuất nào', async () => {
  fakeTripServer()
  const user = openTrip()
  await user.click(await button('Chốt thứ tự'))
  expect(await route().findByText('42,0 km · 1 giờ 30 phút', {}, SLOW)).toBeInTheDocument()
  expect(await screen.findByText(/^Chưa có đề xuất tuyến nào/, {}, SLOW)).toBeInTheDocument()
  expect(screen.queryByText(/^Lần tối ưu/)).toBeNull()
  expect(screen.queryByText(/^Tuyến #/)).toBeNull()
})

test('đề xuất đi đúng thứ tự đang lưu, chưa có phương án xếp hàng: duyệt ngay, không hỏi', async () => {
  const server = fakeTripServer({ proposals: [[31, 12, 27]], proposed: true })
  const user = openTrip()
  await user.click(await button('Duyệt phương án'))
  expect(await screen.findByText('Đã duyệt phương án tuyến A', {}, SLOW)).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(server.sent(APPROVE)).toHaveLength(1)
  await waitFor(() => expect(tripStatus()).toHaveTextContent('Đã lập kế hoạch'), SLOW)
})

test('đề xuất cùng thứ tự mà chuyến đang có phương án xếp hàng: máy chủ vẫn bỏ phương án nên hỏi một lần trước khi duyệt', async () => {
  const server = fakeTripServer({ status: 'PLANNED', routed: true, loadPlan: true, proposals: [[31, 12, 27]], proposed: true })
  const user = openTrip()
  await user.click(await button('Duyệt phương án'))
  const dialog = await screen.findByRole('dialog', { name: 'Duyệt tuyến A?' })
  expect(dialog).toHaveTextContent('Thứ tự điểm giao giữ nguyên. Phương án xếp hàng đang có sẽ lỗi thời: phải tối ưu xếp hàng lại rồi duyệt lại.')
  expect(within(dialog).queryByRole('table')).toBeNull()
  await user.click(within(dialog).getByRole('button', { name: 'Chưa duyệt' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(server.sent(APPROVE)).toHaveLength(0)
  expect(server.state.loadPlan).toBe(true)

  await user.click(await button('Duyệt phương án'))
  await user.click(await screen.findByRole('button', { name: 'Duyệt tuyến A' }))
  expect(await screen.findByText('Đã duyệt phương án tuyến A', {}, SLOW)).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(server.sent(APPROVE)).toHaveLength(1)
  expect(stopNames()).toStrictEqual(['Điểm 3', 'Điểm 1', 'Điểm 2'])
})

test('đề xuất tính theo danh sách điểm giao cũ: nút duyệt mờ kèm lý do, không gọi máy chủ để bị từ chối', async () => {
  const server = fakeTripServer({ proposals: [[31, 12], [12, 31]], proposed: true })
  const user = openTrip()
  const approve = await screen.findAllByRole('button', { name: 'Duyệt phương án' }, SLOW)
  expect(approve).toHaveLength(2)
  for (const item of approve) {
    expect(item).toBeDisabled()
    expect(item).toHaveAccessibleDescription('Điểm giao của chuyến đã thay đổi sau lần tối ưu này nên không duyệt được nữa. Muốn có đề xuất mới thì bấm "Tối ưu tuyến" ở Chi tiết chuyến.')
  }
  // Một lần tối ưu nói một lần, không lặp ở từng đề xuất
  expect(screen.getAllByText(/đã thay đổi sau lần tối ưu này/)).toHaveLength(1)
  await user.click(approve[0]!)
  expect(server.sent(APPROVE)).toHaveLength(0)
  // Hai cách kia vẫn dùng được
  expect(await button('Chốt thứ tự')).toBeEnabled()
  expect(await button('Tối ưu tuyến')).toBeEnabled()
})

test('điểm giao vừa đổi ở nơi khác lúc bấm duyệt: câu của app, màn đọc lại chuyến và khoá đề xuất cũ', async () => {
  const server = fakeTripServer({ proposals: [[31, 12, 27]], proposed: true })
  const user = openTrip()
  const approve = await button('Duyệt phương án')
  server.state.order = [31, 12]
  await user.click(approve)
  expect(await screen.findByText('Điểm giao hoặc thứ tự giao của chuyến vừa thay đổi nên thứ tự này không dùng được nữa. Xem lại chuyến rồi thử lại.', {}, SLOW)).toBeInTheDocument()
  expect(screen.queryByText(/Đã duyệt phương án/)).toBeNull()
  await waitFor(() => expect(stopNames()).toStrictEqual(['Điểm 3', 'Điểm 1']), SLOW)
  expect(await button('Duyệt phương án')).toBeDisabled()
  expect(tripStatus()).toHaveTextContent('Nháp')
  expect(document.body.textContent).not.toContain('STOP_ORDER_INVALID')
})

test('đang có phương án xếp hàng: đổi thứ tự thì hỏi một lần rồi mới gửi, và nói phương án cũ đã lỗi thời', async () => {
  const server = fakeTripServer({ status: 'PLANNED', routed: true, loadPlan: true })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  const dialog = await screen.findByRole('dialog', { name: 'Đổi thứ tự điểm giao?' })
  expect(dialog).toHaveTextContent('lỗi thời')
  await user.click(within(dialog).getByRole('button', { name: 'Giữ thứ tự đang có' }))
  expect(server.sent(CONFIRM)).toStrictEqual([])
  // Không chốt thì bản nháp vẫn còn để sắp tiếp
  expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 3', 'Điểm 2'])

  await user.click(await button('Chốt thứ tự'))
  await user.click(await screen.findByRole('button', { name: 'Chốt thứ tự mới' }))
  expect(await screen.findByText('Đã chốt thứ tự 3 điểm giao', {}, SLOW)).toBeInTheDocument()
  expect(screen.getByText('Phương án xếp hàng cũ đã lỗi thời. Tối ưu xếp hàng lại rồi duyệt lại.')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(server.sent(CONFIRM)).toStrictEqual([{ stopIds: [12, 31, 27] }])
})

test('chốt đúng thứ tự đang lưu thì không hỏi, phương án xếp hàng giữ nguyên', async () => {
  const server = fakeTripServer({ status: 'DRAFT', loadPlan: true })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Đưa Điểm 1 ra sau'))
  expect(panel().getByText('Chưa chốt')).toBeInTheDocument()
  await user.click(await button('Chốt thứ tự'))
  expect(await screen.findByText('Đã chốt thứ tự 3 điểm giao', {}, SLOW)).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByText(/đã lỗi thời/)).toBeNull()
  expect(server.sent(CONFIRM)).toStrictEqual([{ stopIds: [31, 12, 27] }])
  expect(server.state.loadPlan).toBe(true)
})

test('duyệt tuyến xong tự sắp lại: thứ tự cuối cùng là thứ tự tự sắp, giờ đến tính lại, phương án xếp hàng cũ lỗi thời', async () => {
  const server = fakeTripServer({ proposals: [[12, 27, 31]], proposed: true })
  const user = openTrip()
  await user.click(await button('Duyệt phương án'))
  await user.click(await screen.findByRole('button', { name: 'Duyệt tuyến A' }))
  await waitFor(() => expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 2', 'Điểm 3']), SLOW)

  await user.click(await button('Đưa Điểm 3 lên trước'))
  // Đang sắp dở thì giờ đến của thứ tự cũ không còn đúng nên không hiện
  expect(arrivals()).toStrictEqual([undefined, undefined, undefined])
  await user.click(await button('Chốt thứ tự'))
  expect(await screen.findByText('Đã chốt thứ tự 3 điểm giao', {}, SLOW)).toBeInTheDocument()
  expect(server.sent(CONFIRM)).toStrictEqual([{ stopIds: [12, 31, 27] }])
  expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 3', 'Điểm 2'])
  await waitFor(() => expect(arrivals()).toStrictEqual(['08:30 05/01', '09:00 05/01', '09:30 05/01']), SLOW)
})

test('duyệt một đề xuất lúc đang sắp dở thì bỏ bản nháp, màn theo thứ tự vừa duyệt', async () => {
  fakeTripServer({ proposals: [[12, 27, 31]], proposed: true })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 2 lên trước'))
  expect(panel().getByText('Chưa lưu')).toBeInTheDocument()
  await user.click(await button('Duyệt phương án'))
  await user.click(await screen.findByRole('button', { name: 'Duyệt tuyến A' }))
  await waitFor(() => expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 2', 'Điểm 3']), SLOW)
  expect(panel().getByText('Đã chốt')).toBeInTheDocument()
})

test('dịch vụ bản đồ chưa trả lời: thứ tự vẫn lưu, chuyến vẫn Đã lập kế hoạch, không vẽ số nào và tính lại được sau', async () => {
  const server = fakeTripServer({ maps: false })
  const user = openTrip()
  await user.click(await button('Chốt thứ tự'))
  expect(await panel().findByText('Chưa có quãng đường và giờ đến dự kiến', {}, SLOW)).toBeInTheDocument()
  expect(panel().getByText('Chưa nhận được tuyến từ dịch vụ bản đồ. Lát nữa bấm "Tính lại giờ đến".')).toBeInTheDocument()
  expect(panel().getByText('Thứ tự giao đã lưu nên vẫn tối ưu xếp hàng được.')).toBeInTheDocument()
  await waitFor(() => expect(tripStatus()).toHaveTextContent('Đã lập kế hoạch'), SLOW)
  expect(stopNames()).toStrictEqual(['Điểm 3', 'Điểm 1', 'Điểm 2'])
  expect(arrivals()).toStrictEqual([undefined, undefined, undefined])
  expect(route().queryByText(/\d km/)).toBeNull()
  expect(route().queryByText(/ROUTE_SERVICE/)).toBeNull()

  await user.click(await button('Tính lại giờ đến'))
  expect(await screen.findByText('Chưa tính được giờ đến. Thứ tự giao vẫn giữ nguyên.', {}, SLOW)).toBeInTheDocument()
  expect(server.sent(CONFIRM)).toStrictEqual([{ stopIds: [31, 12, 27] }, { stopIds: [31, 12, 27] }])
})

test('bản đồ trả lời lại: "Tính lại giờ đến" cho giờ đến của đúng thứ tự đang có', async () => {
  const server = fakeTripServer({ status: 'PLANNED' })
  const user = openTrip()
  await user.click(await button('Tính lại giờ đến'))
  expect(await screen.findByText('Đã tính lại giờ đến dự kiến', {}, SLOW)).toBeInTheDocument()
  await waitFor(() => expect(arrivals()).toStrictEqual(['08:30 05/01', '09:00 05/01', '09:30 05/01']), SLOW)
  expect(panel().queryByText('Chưa có quãng đường và giờ đến dự kiến')).toBeNull()
  expect(server.sent(CONFIRM)).toStrictEqual([{ stopIds: [31, 12, 27] }])
})

test('điểm chưa có toạ độ: chốt vẫn được, màn nói tên điểm và chỗ thêm toạ độ', async () => {
  fakeTripServer({ stops: [{ id: 31, name: 'Điểm 3' }, { id: 12, name: 'Điểm 1', located: false }] })
  const user = openTrip()
  await user.click(await button('Chốt thứ tự'))
  expect(await panel().findByText('Điểm chưa có toạ độ: Điểm 1. Thêm toạ độ ở yêu cầu giao rồi bấm "Tính lại giờ đến".', {}, SLOW)).toBeInTheDocument()
  expect(panel().getByRole('link', { name: 'Mở Yêu cầu giao' })).toHaveAttribute('href', '/yeu-cau-giao')
  await waitFor(() => expect(tripStatus()).toHaveTextContent('Đã lập kế hoạch'), SLOW)
  expect(arrivals()).toStrictEqual([undefined, undefined])
})

test('kho xuất phát chưa có toạ độ: nói đúng là kho, không bảo thử lại suông', async () => {
  fakeTripServer({ depotLocated: false })
  const user = openTrip()
  await user.click(await button('Chốt thứ tự'))
  expect(await panel().findByText('Kho xuất phát chưa có toạ độ. Chọn lại kho ở màn sửa chuyến rồi bấm "Tính lại giờ đến".', {}, SLOW)).toBeInTheDocument()
  expect(panel().queryByText(/Điểm chưa có toạ độ/)).toBeNull()
  expect(panel().queryByText(/Chưa tính được tuyến cho thứ tự này/)).toBeNull()
})

test('lý do app chưa biết: một câu chung, không hiện mã thô', async () => {
  fakeTripServer({ confirm: () => ({ body: { success: true, data: { tripId: 5, status: 'PLANNED', orderChanged: false, loadPlansMarkedStale: false, routeAvailable: false, stops: [], warnings: ['TOLL_DATA_EXPIRED'] } } }), status: 'PLANNED' })
  const user = openTrip()
  await user.click(await button('Tính lại giờ đến'))
  expect(await panel().findByText('Chưa tính được tuyến cho thứ tự này. Bấm "Tính lại giờ đến" để thử lại.', {}, SLOW)).toBeInTheDocument()
  expect(document.body.textContent).not.toContain('TOLL_DATA_EXPIRED')
})

test('máy chủ từ chối vì điểm giao vừa đổi: nói rõ và giữ bản nháp, không báo đã chốt', async () => {
  fakeTripServer({ confirm: () => ({ status: 400, body: { success: false, code: 'STOP_ORDER_INVALID', message: 'thông điệp thô' } }) })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  expect(await panel().findByRole('alert', {}, SLOW)).toHaveTextContent('Danh sách điểm giao của chuyến vừa thay đổi nên chưa chốt được. Màn đã đọc lại chuyến: xem lại thứ tự rồi chốt lại.')
  expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 3', 'Điểm 2'])
  expect(panel().getByText('Chưa lưu')).toBeInTheDocument()
  expect(screen.queryByText(/Đã chốt thứ tự/)).toBeNull()
  expect(document.body.textContent).not.toContain('thông điệp thô')
})

test('kho đã bắt đầu soạn hàng ở nơi khác: từ chối 409 bằng câu của app, đọc lại chuyến và khoá sắp lại', async () => {
  const server = fakeTripServer({ status: 'PLANNED', routed: true })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  server.state.status = 'LOADING'
  await user.click(await button('Chốt thứ tự'))
  await waitFor(() => expect(tripStatus()).toHaveTextContent('Đang xếp hàng'), SLOW)
  expect(panel().getByRole('alert')).toHaveTextContent('Chuyến đã sang pha vận hành, không sửa được nữa.')
  expect(screen.queryByText(/Đã chốt thứ tự/)).toBeNull()
  expect(document.body.textContent).not.toContain('TRIP_NOT_EDITABLE')
  expect(screen.queryByRole('button', { name: 'Chốt thứ tự' })).toBeNull()
  expect(stopNames()).toStrictEqual(['Điểm 3', 'Điểm 1', 'Điểm 2'])
})

test.each([
  ['không có quyền chốt', 403, 'UNAUTHORIZED', 'Bạn không có quyền thực hiện thao tác này.'],
  ['chuyến không còn, hoặc của công ty khác', 404, 'TRIP_NOT_FOUND', 'Không tìm thấy chuyến.'],
])('%s: câu của app, bản nháp giữ nguyên, không mã hay chữ thô của máy chủ', async (_case, status, code, sentence) => {
  fakeTripServer({ confirm: () => ({ status, body: { success: false, code, message: 'thông điệp thô' } }) })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  expect(await panel().findByRole('alert', {}, SLOW)).toHaveTextContent(sentence)
  expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 3', 'Điểm 2'])
  expect(screen.queryByText(/Đã chốt thứ tự/)).toBeNull()
  for (const raw of ['thông điệp thô', code]) expect(document.body.textContent).not.toContain(raw)
})

test('mất mạng: báo lỗi, giữ bản nháp, không báo thành công giả; có mạng lại thì chốt được', async () => {
  let online = false
  const server = fakeTripServer({ confirm: () => { if (!online) throw new TypeError('Failed to fetch'); return undefined } })
  const user = openTrip()
  await user.click(await button('Đưa Điểm 1 lên trước'))
  await user.click(await button('Chốt thứ tự'))
  expect(await panel().findByRole('alert', {}, SLOW)).toBeInTheDocument()
  expect(screen.queryByText(/Đã chốt thứ tự/)).toBeNull()
  expect(stopNames()).toStrictEqual(['Điểm 1', 'Điểm 3', 'Điểm 2'])
  expect(server.state.status).toBe('DRAFT')

  online = true
  await user.click(await button('Chốt thứ tự'))
  expect(await screen.findByText('Đã chốt thứ tự 3 điểm giao', {}, SLOW)).toBeInTheDocument()
  expect(server.state.order).toStrictEqual([12, 31, 27])
})

test('quản lý công ty thấy thứ tự và trạng thái, không có nút sắp, chốt hay duyệt', async () => {
  role.current = 'companyManager'
  fakeTripServer({ proposals: [[12, 27, 31]], proposed: true })
  openTrip()
  expect(await screen.findByText('Điều phối viên chưa chốt thứ tự giao của chuyến này.', {}, SLOW)).toBeInTheDocument()
  expect(panel().getByText('Chưa chốt')).toBeInTheDocument()
  expect(stopNames()).toStrictEqual(['Điểm 3', 'Điểm 1', 'Điểm 2'])
  for (const name of [/Chốt thứ tự/, /Đưa .* (lên trước|ra sau)/, /Tối ưu tuyến/, /Duyệt/]) expect(screen.queryByRole('button', { name })).toBeNull()
})

test('xe đang chạy mà chuyến không có tuyến: vẫn xem được thứ tự, không giờ đến nào, không nút, không báo lỗi và không mời bấm nút không có', async () => {
  fakeTripServer({ status: 'IN_TRANSIT', stops: [{ id: 31, name: 'Điểm 3' }, { id: 12, name: 'Điểm 1', located: false }, { id: 27, name: 'Điểm 2' }] })
  openTrip()
  expect(await screen.findByText('Chuyến này chưa có đề xuất tuyến nào.', {}, SLOW)).toBeInTheDocument()
  expect(stopNames()).toStrictEqual(['Điểm 3', 'Điểm 1', 'Điểm 2'])
  expect(arrivals()).toStrictEqual([undefined, undefined, undefined])
  expect(route().getByText('1 điểm giao chưa có tọa độ nên không thể hiển thị trên bản đồ.')).toBeInTheDocument()
  expect(route().queryByText(/Không đọc được tuyến đã lưu/)).toBeNull()
  expect(route().queryByRole('alert')).toBeNull()
  expect(route().queryByText(/ km/)).toBeNull()
  for (const name of [/Chốt thứ tự/, /Đưa .* (lên trước|ra sau)/, /Tối ưu tuyến/, /Tính lại giờ đến/, /Duyệt/]) expect(screen.queryByRole('button', { name })).toBeNull()
})

test('kho đang xếp: thứ tự chỉ để xem, vẫn có giờ đến', async () => {
  fakeTripServer({ status: 'LOADING', routed: true })
  openTrip()
  await waitFor(() => expect(arrivals()).toStrictEqual(['08:30 05/01', '09:00 05/01', '09:30 05/01']), SLOW)
  expect(panel().getByText('Đã chốt')).toBeInTheDocument()
  expect(await screen.findByText('Chuyến này chưa có đề xuất tuyến nào.', {}, SLOW)).toBeInTheDocument()
  for (const name of [/Chốt thứ tự/, /Đưa .* (lên trước|ra sau)/, /Tối ưu tuyến/, /Tính lại giờ đến/]) expect(screen.queryByRole('button', { name })).toBeNull()
})
