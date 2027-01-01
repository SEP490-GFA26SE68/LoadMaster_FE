import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { encodePolyline } from '@/domain/routing/polyline'
import { envelope, page, stubBackend, type FakeCall } from '@/test/fake-backend'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { MonitoringPage } from './MonitoringPage'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['monitoring']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'monitoring',
}))

/**
 * Màn Giám sát khi nhóm `monitoring` nối backend: bảng và giám sát các chuyến đọc `fetch` giả theo `MonitoringController`; đăng nhập vẫn
 * là phiên kho mẫu (chỉ để dựng màn). Màn chỉ còn việc backend làm được, giờ đến của máy chủ không mang MOCK RESULT.
 */
const TRIP = 'TRIP-20261018-0A1B2C3D'
const TRIP_B = 'TRIP-20261018-OTHER01'
const EXCEPTION = { id: '31', tripId: TRIP, type: 'TRAFFIC', description: 'Kẹt xe cầu Đồng Nai', delayMinutes: 25, reportedAt: '2026-10-18T09:10:00', reportedBy: '4' }

let status = 'OPEN'
/** Máy chủ từ chối đổi thứ tự vì kiện bị che kín lối dỡ. */
let reorderBlocked = false
/** Hai chuyến đang chạy: bản đồ chỉ xe của chuyến đang chọn. */
let withOtherTrip = false
/**
 * Chuyến B chạy theo thứ tự đã chốt mà không có tuyến: hạn là hạn giao của khách. Hai điểm sau chưa có toạ độ nên máy chủ liệt kê chúng mà
 * **không có trường `eta`**: hạn của điểm 2 chưa tới (không có mức hạn), hạn của điểm 3 đã qua (`MISSED`).
 */
let withoutRoute = false
/** Chuyến B đã giao điểm 1: điểm kế tiếp là điểm chưa có toạ độ. */
let firstDelivered = false
/** Trạng thái sự cố của chuyến B; `null` là không có sự cố. */
let otherException: string | null = null
const OLD_ROUTE = encodePolyline([{ lat: 10.93, lng: 106.88 }, { lat: 10.95, lng: 106.82 }])
const NEW_ROUTE = encodePolyline([{ lat: 10.93, lng: 106.88 }, { lat: 10.9, lng: 106.77 }, { lat: 10.95, lng: 106.82 }])
let routePolyline = OLD_ROUTE
let calls: FakeCall[] = []
/** Lời từ chối `MISSING_STOP_COORDINATES` không kèm điểm nào. */
const UNNAMED = { status: 400, body: { success: false, code: 'MISSING_STOP_COORDINATES', message: 'Điểm {stopNumbers} chưa có toạ độ' } }
let unnamed: 'propose' | 'confirm' | null = null

const tripABoard = {
  tripId: TRIP, name: TRIP, vehicleName: 'Hino 500 · 51C-284.19', driverName: 'Trần Văn Hùng', depot: { name: 'Kho Long Bình', lat: 10.93, lng: 106.88 },
  stops: [
    { id: 7, number: 1, name: 'Co.opmart Biên Hoà', lat: 10.95, lng: 106.82 },
    { id: 8, number: 2, name: 'Bách Hoá Xanh Dĩ An', lat: 10.9, lng: 106.77 },
  ],
}
const tripBBoard = {
  tripId: TRIP_B, name: TRIP_B, vehicleName: 'Isuzu 51C-111.11', driverName: 'Phạm Văn An', depot: { name: 'Kho 2', lat: 10.78, lng: 106.7 },
  stops: [{ id: 9, number: 1, name: 'Điểm B', lat: 10.79, lng: 106.71 }],
}
const tripBWithoutRoute = { ...tripBBoard, stops: [...tripBBoard.stops, { id: 10, number: 2, name: 'Điểm chưa có toạ độ', lat: null, lng: null }, { id: 12, number: 3, name: 'Điểm quá hạn', lat: null, lng: null }] }
const TIMELESS_STOPS = [
  { stopId: '10', number: 2, deadline: '2026-10-18T11:00:00' },
  { stopId: '12', number: 3, deadline: '2026-10-18T09:00:00', deadlineStatus: 'MISSED' },
]

beforeEach(() => {
  status = 'OPEN'
  reorderBlocked = false
  withOtherTrip = false
  withoutRoute = false
  firstDelivered = false
  otherException = null
  unnamed = null
  routePolyline = OLD_ROUTE
  connectApiAuth(() => Promise.resolve('token-1'))
  calls = stubBackend({
    'GET /api/dispatcher/dashboard': () => ({
      body: envelope({
        trips: withOtherTrip ? [tripABoard, withoutRoute ? tripBWithoutRoute : tripBBoard] : [tripABoard],
        userNames: { '4': 'Lê Thị Mai' },
      }),
    }),
    'GET /api/trips/monitoring': () => ({
      body: envelope([
        {
          tripId: TRIP,
          location: { lat: 10.92, lng: 106.8, speedKmh: 40, heading: 270, recordedAt: '2026-10-18T09:05:00', source: 'GPS' },
          stops: [{ stopId: 8, number: 2, eta: '2026-10-18T10:00:00', deadline: '2026-10-18T10:30:00', deadlineStatus: 'OK' }],
          alerts: [],
          exceptions: [{ ...EXCEPTION, status }],
          routeLegs: [{ legId: 11, legSequence: 1, polyline: routePolyline }],
          refreshMs: 30000,
          isMockResult: false,
        },
        ...(withOtherTrip ? [{
          tripId: TRIP_B,
          location: { lat: 10.78, lng: 106.69, speedKmh: 32, heading: 90, recordedAt: '2026-10-18T09:06:00', source: 'GPS' },
          stops: [
            ...(firstDelivered ? [] : [{ stopId: 9, number: 1, eta: '2026-10-18T10:20:00', ...(withoutRoute ? { deadline: '2026-10-18T10:05:00', deadlineStatus: 'MISSED' } : { deadlineStatus: 'OK' }) }]),
            ...(withoutRoute ? TIMELESS_STOPS : []),
          ],
          ...(withoutRoute ? { routeLegs: [] } : {}),
          alerts: [],
          exceptions: otherException ? [{ ...EXCEPTION, id: '32', tripId: TRIP_B, description: 'Hỏng xe', status: otherException }] : [],
          refreshMs: 30000,
          isMockResult: false,
        }] : []),
      ]),
    }),
    [`GET /api/trips/${TRIP}/location/history`]: { body: envelope([]) },
    [`GET /api/trips/${TRIP_B}/location/history`]: { body: envelope([]) },
    [`GET /api/trips/${TRIP_B}/route-plans/active`]: { status: 404, body: { success: false, code: 'ROUTE_PLAN_NOT_FOUND', message: 'x' } },
    [`POST /api/trips/${TRIP}/exceptions/31/resolve`]: () => {
      status = 'RESOLVED'
      return { body: envelope({ ...EXCEPTION, status, resolution: { at: '2026-10-18T09:20:00', by: '4' } }) }
    },
    'GET /api/delivery-requirements': {
      body: envelope(page([{ id: 41, customerName: 'Bách Hoá Xanh', destination: '215 Quốc lộ 1K', deadline: '2026-10-18T10:30:00', tripId: 55, tripCode: TRIP }])),
    },
    'GET /api/trips/55/detail': {
      body: envelope({ trip: { id: 55 }, stops: [{ id: 8, deliveryRequirementId: 41, stopSequence: 2, stopName: 'Bách Hoá Xanh Dĩ An', status: 'PENDING' }] }),
    },
    [`POST /api/trips/${TRIP}/exceptions/31/renegotiate`]: () => ({ body: envelope({ ...EXCEPTION, status, escalation: { reason: 'NO_ROUTE', at: '2026-10-18T09:15:00', by: '4' } }) }),
    [`POST /api/trips/${TRIP}/stops/reorder`]: () => (reorderBlocked
      ? { status: 409, body: { success: false, code: 'STOP_ORDER_BLOCKS_CARGO', message: 'x', errors: { packages: ['PK-0012'], stopIds: ['7'] } } }
      : { body: envelope({ tripId: 55, tripCode: TRIP, stops: [{ stopId: 8, sequence: 1 }, { stopId: 7, sequence: 2 }], partial: [] }) }),
    [`POST /api/trips/${TRIP}/exceptions/31/escalate`]: () => {
      status = 'ESCALATED'
      return { body: envelope({ ...EXCEPTION, status, escalation: { reason: 'NO_ROUTE', at: '2026-10-18T09:15:00', by: '4' } }) }
    },
    [`POST /api/trips/${TRIP_B}/reroute`]: { status: 400, body: { success: false, code: 'MISSING_STOP_COORDINATES', message: 'x', errors: { stopIds: [10] } } },
    [`POST /api/trips/${TRIP}/reroute`]: () => (unnamed === 'propose' ? UNNAMED : {
      body: envelope({
        tripId: TRIP,
        requestedAt: '2026-10-18T09:15:00',
        stopId: 8,
        stopNumber: 2,
        isMockResult: false,
        options: [
          { index: 0, route: 'BYPASS', distanceKm: 12.4, durationMinutes: 21, extraMs: 0, eta: '2026-10-18T10:05:00' },
          { index: 1, route: 'HIGHWAY', distanceKm: 18.0, durationMinutes: 16, extraMs: 0, eta: '2026-10-18T10:00:00' },
        ],
      }),
    }),
    [`POST /api/trips/${TRIP}/reroute/1/confirm`]: () => {
      if (unnamed === 'confirm') return UNNAMED
      routePolyline = NEW_ROUTE
      return {
        body: envelope({
          index: 1, route: 'HIGHWAY', distanceKm: 18.0, durationMinutes: 16, extraMs: 0, eta: '2026-10-18T10:00:00',
          stopNumber: 2, confirmedAt: '2026-10-18T09:16:00', confirmedBy: '4',
        }),
      }
    },
  }).calls
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderPage(role: Role) {
  signedInAs(role)
  const router = createMemoryRouter([{ path: '/giam-sat', element: <MonitoringPage /> }], { initialEntries: ['/giam-sat'] })
  return render(
    <I18nProvider>
      <AuthProvider>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <RouterProvider router={router} />
          <Toaster />
        </QueryClientProvider>
      </AuthProvider>
    </I18nProvider>,
  )
}

const SLOW = { timeout: 8000 }

test('điều phối viên xem chuyến của backend: không liên kết chuyến; xử lý sự cố gọi backend', async () => {
  const user = userEvent.setup()
  renderPage('dispatcher')
  const panel = within(await screen.findByRole('region', { name: `Giám sát chuyến ${TRIP}` }, SLOW))
  expect(panel.queryByRole('link', { name: 'Mở chuyến' })).toBeNull()
  expect(panel.getByRole('button', { name: 'Đổi thứ tự điểm' })).toBeEnabled()
  expect(panel.getByRole('button', { name: 'Báo sự cố' })).toBeInTheDocument()

  // Điểm 1 không còn trong giờ đến của máy chủ: đã giao xong; điểm 2 có giờ đến và hạn theo kế hoạch của tuyến
  const rows = within(panel.getByRole('table', { name: 'Giờ đến từng điểm' })).getAllByRole('row').slice(1)
  await waitFor(() => expect(rows[0]).toHaveTextContent('Đã giao xong'))
  expect(rows[1]).toHaveTextContent('10:00')
  expect(rows[1]).toHaveTextContent('Kịp hạn')
  expect(panel.getByText('Giờ đến ước tính theo vị trí xe, chưa cộng thời gian dừng ở mỗi điểm; hạn là giờ kế hoạch của tuyến, chuyến chưa có tuyến thì là hạn của khách.')).toBeInTheDocument()
  expect(screen.queryAllByText('MOCK RESULT')).toHaveLength(0)

  expect(await panel.findByRole('button', { name: 'Tìm tuyến khác' })).toBeInTheDocument()
  expect(panel.getByRole('button', { name: 'Không có tuyến khả thi — chuyển quản lý' })).toBeInTheDocument()
  await user.click(panel.getByRole('button', { name: 'Đã xử lý' }))
  await waitFor(() => expect(calls.some((call) => call.method === 'POST' && call.path === `/api/trips/${TRIP}/exceptions/31/resolve`)).toBe(true))
  await waitFor(() => expect(panel.queryByRole('button', { name: 'Đã xử lý' })).toBeNull())

  // Chỉ máy chủ của app — bản đồ đọc tuyến đã lưu của chuyến, không gọi dịch vụ chỉ đường công khai nào
  const paths = new Set(calls.map((call) => `${call.method} ${call.path}`))
  expect([...paths].sort()).toEqual([
    'GET /api/dispatcher/dashboard',
    `GET /api/trips/${TRIP}/location/history`,
    `GET /api/trips/${TRIP}/route-plans/active`,
    'GET /api/trips/monitoring',
    `POST /api/trips/${TRIP}/exceptions/31/resolve`,
  ].sort())
})

test('đổi thứ tự điểm qua máy chủ: máy chủ từ chối vì kiện bị che kín thì hộp nêu kiện và điểm; lần sau áp dụng được', async () => {
  const user = userEvent.setup()
  reorderBlocked = true
  renderPage('dispatcher')
  const panel = within(await screen.findByRole('region', { name: `Giám sát chuyến ${TRIP}` }, SLOW))
  await user.click(panel.getByRole('button', { name: 'Đổi thứ tự điểm' }))
  const dialog = within(await screen.findByRole('dialog'))
  await user.click(dialog.getByRole('button', { name: 'Dời Bách Hoá Xanh Dĩ An lên' }))
  await user.click(dialog.getByRole('button', { name: 'Áp dụng thứ tự mới' }))
  const list = await dialog.findByRole('list', { name: 'Kiện bị chắn' })
  expect(list).toHaveTextContent('PK-0012 — điểm 1 · Co.opmart Biên Hoà')

  reorderBlocked = false
  await user.click(dialog.getByRole('button', { name: 'Áp dụng thứ tự mới' }))
  expect(await screen.findByText(`Đã đổi thứ tự điểm giao của chuyến ${TRIP}.`, undefined, SLOW)).toBeInTheDocument()
  expect(calls.filter((call) => call.path === `/api/trips/${TRIP}/stops/reorder`).map((call) => call.body)).toEqual([{ stopIds: [8, 7] }, { stopIds: [8, 7] }])
})

test('điều phối viên chuyển sự cố cho quản lý: gọi backend, sự cố thành Đã chuyển quản lý', async () => {
  const user = userEvent.setup()
  renderPage('dispatcher')
  const panel = within(await screen.findByRole('region', { name: `Giám sát chuyến ${TRIP}` }, SLOW))
  await user.click(await panel.findByRole('button', { name: 'Không có tuyến khả thi — chuyển quản lý' }))
  await waitFor(() => expect(calls.some((call) => call.method === 'POST' && call.path === `/api/trips/${TRIP}/exceptions/31/escalate`)).toBe(true))
  await waitFor(() => expect(panel.queryByRole('button', { name: 'Không có tuyến khả thi — chuyển quản lý' })).toBeNull(), SLOW)
  expect(panel.getAllByText('Đã chuyển quản lý').length).toBeGreaterThan(0)
})

test('quản lý công ty: không xử lý sự cố ở tab chuyến; tab "Sự cố cần xử lý" đọc sự cố máy chủ đã chuyển lên và gia hạn qua máy chủ', async () => {
  status = 'ESCALATED'
  const user = userEvent.setup()
  renderPage('companyManager')
  expect(await screen.findByRole('region', { name: `Giám sát chuyến ${TRIP}` }, SLOW)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Đã xử lý' })).toBeNull()
  await user.click(screen.getByRole('tab', { name: /Sự cố cần xử lý/ }))
  const list = within(await screen.findByRole('list', { name: 'Sự cố cần xử lý' }, SLOW))
  expect(list.getByText('Kẹt xe cầu Đồng Nai')).toBeInTheDocument()
  expect(calls.some((call) => call.method !== 'GET' && call.path.startsWith('/api/'))).toBe(false)

  // Yêu cầu giao của chuyến đọc từ máy chủ: chọn sẵn yêu cầu ở điểm chưa giao, hạn hiện tại điền sẵn
  await user.click(list.getByRole('button', { name: 'Nhập hạn mới' }))
  const dialog = within(await screen.findByRole('dialog', {}, SLOW))
  expect((await dialog.findAllByText(/41 · Bách Hoá Xanh Dĩ An · điểm 2/, {}, SLOW)).length).toBeGreaterThan(0)
  await user.type(dialog.getByRole('textbox', { name: 'Đã liên hệ khách' }), 'Khách đồng ý nhận muộn')
  await user.click(dialog.getByRole('button', { name: 'Lưu hạn mới' }))
  await waitFor(() => expect(calls.some((call) => call.method === 'POST' && call.path === `/api/trips/${TRIP}/exceptions/31/renegotiate`)).toBe(true))
  const post = calls.find((call) => call.path === `/api/trips/${TRIP}/exceptions/31/renegotiate`)
  expect(post?.body).toEqual({ requirementId: 41, newDeadline: '2026-10-18T10:30:00', contactNote: 'Khách đồng ý nhận muộn' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), SLOW)
})

test('chọn một chuyến: bản đồ chỉ xe GPS của chuyến đó, không hiện xe chuyến khác', async () => {
  withOtherTrip = true
  const user = userEvent.setup()
  const vehicleOf = (trip: string) => new RegExp(`^Vị trí xe: chuyến ${trip},.*GPS`)
  renderPage('dispatcher')
  const map = within(await screen.findByRole('region', { name: 'Bản đồ các xe đang vận chuyển' }, SLOW))
  expect(await map.findByText(vehicleOf(TRIP))).toBeInTheDocument()
  expect(map.queryByText(vehicleOf(TRIP_B))).toBeNull()

  await user.click(within(screen.getByRole('list', { name: 'Chuyến đang vận chuyển' })).getByRole('button', { name: new RegExp(TRIP_B) }))
  expect(await map.findByText(vehicleOf(TRIP_B))).toBeInTheDocument()
  expect(map.queryByText(vehicleOf(TRIP))).toBeNull()
})

test('chuyến đang chạy mà không có tuyến: so với hạn giao của khách, điểm chưa có toạ độ không bị coi là đã giao, bản đồ nối thẳng, không báo lỗi tải', async () => {
  withOtherTrip = true
  withoutRoute = true
  const user = userEvent.setup()
  renderPage('dispatcher')
  await user.click(within(await screen.findByRole('list', { name: 'Chuyến đang vận chuyển' }, SLOW)).getByRole('button', { name: new RegExp(TRIP_B) }))
  const panel = within(await screen.findByRole('region', { name: `Giám sát chuyến ${TRIP_B}` }, SLOW))
  const rows = within(panel.getByRole('table', { name: 'Giờ đến từng điểm' })).getAllByRole('row').slice(1)
  expect(rows).toHaveLength(3)
  await waitFor(() => expect(rows[0]).toHaveTextContent('10:20'))
  expect(rows[0]).toHaveTextContent('10:05')
  expect(rows[0]).toHaveTextContent('Trễ hạn dự kiến')
  // Có hạn mà chưa có giờ đến: nói rõ, không "Không có hạn", không "Kịp hạn", không coi là đã giao
  expect(rows[1]).toHaveTextContent(/Chưa có giờ đến dự kiến11:00 18\/10Chưa biết có kịp hạn$/)
  // Hạn đã qua: vẫn là trễ dù không có giờ đến
  expect(rows[2]).toHaveTextContent(/Chưa có giờ đến dự kiến09:00 18\/10Trễ hạn dự kiến$/)

  // Kho xuất phát của chuyến → điểm duy nhất có toạ độ; 404 `ROUTE_PLAN_NOT_FOUND` là chuyện thường, không phải lỗi
  await waitFor(() => expect(calls.some((call) => call.path === `/api/trips/${TRIP_B}/route-plans/active`)).toBe(true))
  await waitFor(() => expect(document.querySelector('[data-route-line]')?.getAttribute('points')?.split(' ')).toHaveLength(2), SLOW)
  expect(screen.queryByRole('alert')).toBeNull()
})

test('điểm kế tiếp chưa có toạ độ: danh sách nói chưa có giờ đến; hộp tuyến khác nêu đúng điểm máy chủ từ chối', async () => {
  withOtherTrip = true
  withoutRoute = true
  firstDelivered = true
  otherException = 'OPEN'
  const user = userEvent.setup()
  renderPage('dispatcher')
  const row = within(await screen.findByRole('list', { name: 'Chuyến đang vận chuyển' }, SLOW)).getByRole('button', { name: new RegExp(TRIP_B) })
  await waitFor(() => expect(row).toHaveTextContent('Chưa có giờ đến dự kiến'))
  expect(row).toHaveTextContent('Điểm chưa có toạ độ')
  // chuyến vừa có sự cố vừa trễ hạn: dòng chỉ nói việc cần xử lý trước
  expect(row).toHaveTextContent('1 sự cố')
  expect(row).not.toHaveTextContent('Trễ hạn dự kiến')
  await user.click(row)

  const panel = within(await screen.findByRole('region', { name: `Giám sát chuyến ${TRIP_B}` }, SLOW))
  expect(within(panel.getByRole('table', { name: 'Giờ đến từng điểm' })).getAllByRole('row')[1]).toHaveTextContent('Đã giao xong')
  expect(within(panel.getByRole('table', { name: 'Giờ đến từng điểm' })).getAllByRole('row')[1]).not.toHaveTextContent('Không có hạn')
  await user.click(await panel.findByRole('button', { name: 'Tìm tuyến khác' }))
  const dialog = within(await screen.findByRole('dialog', { name: `Tìm tuyến khác cho chuyến ${TRIP_B}` }))
  const missing = within(await dialog.findByRole('list', { name: 'Điểm chưa có toạ độ' }, SLOW)).getAllByRole('listitem')
  expect(missing.map((item) => item.textContent)).toEqual(['điểm 2 · Điểm chưa có toạ độ'])
  expect(dialog.getByText('Chưa tìm được tuyến khác: điểm kế tiếp chưa có toạ độ')).toBeInTheDocument()
  expect(dialog.queryByText(/tối ưu tuyến/)).toBeNull()
})

test('tìm tuyến khác bị từ chối vì toạ độ mà không kèm điểm nào: vẫn nói đúng việc tìm tuyến khác', async () => {
  unnamed = 'propose'
  const user = userEvent.setup()
  renderPage('dispatcher')
  const panel = within(await screen.findByRole('region', { name: `Giám sát chuyến ${TRIP}` }, SLOW))
  await user.click(await panel.findByRole('button', { name: 'Tìm tuyến khác' }))
  const dialog = within(await screen.findByRole('dialog', { name: `Tìm tuyến khác cho chuyến ${TRIP}` }))
  expect(await dialog.findByText('Chưa tìm được tuyến khác: điểm kế tiếp chưa có toạ độ', {}, SLOW)).toBeInTheDocument()
  expect(dialog.queryByRole('list', { name: 'Điểm chưa có toạ độ' })).toBeNull()
  expect(dialog.queryByText(/tối ưu tuyến|\{/)).toBeNull()
})

test('chọn tuyến khác bị từ chối vì toạ độ: toast nói đúng việc tìm tuyến khác, không nói tối ưu tuyến', async () => {
  unnamed = 'confirm'
  const user = userEvent.setup()
  renderPage('dispatcher')
  const panel = within(await screen.findByRole('region', { name: `Giám sát chuyến ${TRIP}` }, SLOW))
  await user.click(await panel.findByRole('button', { name: 'Tìm tuyến khác' }))
  const dialog = within(await screen.findByRole('dialog', { name: `Tìm tuyến khác cho chuyến ${TRIP}` }))
  await user.click(await dialog.findByRole('radio', { name: /^Cao tốc/ }, SLOW))
  await user.click(dialog.getByRole('button', { name: 'Chọn tuyến này' }))
  expect(await screen.findByText('Chưa tìm được tuyến khác: điểm kế tiếp chưa có toạ độ', {}, SLOW)).toBeInTheDocument()
  expect(screen.queryByText(/tối ưu tuyến được/)).toBeNull()
})

test('tab "Sự cố cần xử lý": điểm chưa có giờ đến vẫn hiện kèm hạn của nó', async () => {
  withOtherTrip = true
  withoutRoute = true
  otherException = 'ESCALATED'
  const user = userEvent.setup()
  renderPage('companyManager')
  expect(await screen.findByRole('region', { name: `Giám sát chuyến ${TRIP}` }, SLOW)).toBeInTheDocument()
  await user.click(screen.getByRole('tab', { name: /Sự cố cần xử lý/ }))
  const list = within(await screen.findByRole('list', { name: 'Sự cố cần xử lý' }, SLOW))
  const stops = list.getAllByText(/^Điểm \d · /).map((name) => name.closest('li')?.textContent)
  expect(stops).toHaveLength(3)
  expect(stops[1]).toMatch(/Chưa có giờ đến dự kiến.*11:00 18\/10.*Chưa biết có kịp hạn$/)
  expect(stops[2]).toMatch(/Chưa có giờ đến dự kiến.*09:00 18\/10.*Trễ hạn dự kiến$/)
})

test('chọn tuyến khác: confirm xong bản đồ vẽ polyline mới từ routeLegs của GET monitoring', async () => {
  const user = userEvent.setup()
  renderPage('dispatcher')
  await screen.findByRole('region', { name: 'Bản đồ các xe đang vận chuyển' }, SLOW)
  await waitFor(() => expect(document.querySelector('[data-route-line]')).not.toBeNull())
  const before = document.querySelector('[data-route-line]')?.getAttribute('points')

  const panel = within(screen.getByRole('region', { name: `Giám sát chuyến ${TRIP}` }))
  await user.click(await panel.findByRole('button', { name: 'Tìm tuyến khác' }))
  const dialog = within(await screen.findByRole('dialog', { name: `Tìm tuyến khác cho chuyến ${TRIP}` }))
  expect(dialog.queryByText('MOCK RESULT')).toBeNull()
  await user.click(dialog.getByRole('radio', { name: /^Cao tốc/ }))
  await user.click(dialog.getByRole('button', { name: 'Chọn tuyến này' }))
  expect(await screen.findByText(`Chuyến ${TRIP} đi Cao tốc`, undefined, SLOW)).toBeInTheDocument()

  await waitFor(() => {
    const after = document.querySelector('[data-route-line]')?.getAttribute('points')
    expect(after).toBeTruthy()
    expect(after).not.toEqual(before)
  }, SLOW)
  expect(calls.some((call) => call.method === 'POST' && call.path === `/api/trips/${TRIP}/reroute/1/confirm`)).toBe(true)
})
