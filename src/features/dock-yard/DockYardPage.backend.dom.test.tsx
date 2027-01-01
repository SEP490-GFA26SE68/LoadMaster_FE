import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeCall, type FakeReply, type FakeRoutes } from '@/test/fake-backend'
import { signedInAs } from '@/test/signed-in'
import { DockYardPage } from './DockYardPage'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['trips', 'warehouse', 'monitoring']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => ['trips', 'warehouse', 'monitoring'].includes(feature),
}))

/**
 * Sân kho đọc máy chủ: chuyến từ `GET /api/trips`, tiến độ từ `GET /api/warehouse/tasks`, xe trên đường từ hai lượt đọc của Giám sát. Kho hay
 * giám sát lỗi thì sân vẫn hiện từ danh sách chuyến, kèm một dòng nói phần nào thiếu. Số của máy chủ không mang MOCK RESULT.
 */
const row = (id: number, name: string, status: string, hour: string) => ({
  id, tripCode: `TRIP-2027-${id}`, tripName: name, status, departureTime: `2027-01-04T${hour}:00`, vehicleId: 3, vehicleName: 'Isuzu NQR75', licensePlate: '51C-123.45',
  driverId: 7, driverName: 'Lê Văn Tài', stopCount: 2, packageCount: 40, hasActiveRoutePlan: true,
})
const PLANNED = row(1, 'Tuyến Dĩ An', 'PLANNED', '08:00')
const LOADING = row(2, 'Tuyến Thủ Đức', 'LOADING', '09:00')
const ON_ROAD = row(3, 'Tuyến Biên Hoà', 'IN_TRANSIT', '06:00')

const listed = (data: readonly unknown[]): FakeReply => ({ body: { success: true, data, page: 0, size: 100, totalElements: data.length, totalPages: 1, last: true } })
const failing: FakeReply = { status: 500, body: { success: false, message: 'x' } }

const TASKS = envelope([{
  tripId: 2, tripCode: 'TRIP-2027-2', tripName: 'Tuyến Thủ Đức', status: 'LOADING', departureTime: '2027-01-04T09:00:00', vehicleInfo: 'Isuzu NQR75', loadPlanId: 5, totalPackages: 40,
  executionId: 9, executionStatus: 'IN_PROGRESS', stagedPackages: 40, loadedPackages: 12,
}])
const BOARD = envelope({
  userNames: {},
  trips: [{
    tripId: 'TRIP-2027-3', name: 'Tuyến Biên Hoà', vehicleName: 'Isuzu NQR75', driverName: 'Lê Văn Tài', depot: { name: 'Kho Long Bình', lat: 10.93, lng: 106.88 },
    stops: [
      { id: 7, number: 1, name: 'Co.opmart Biên Hoà', lat: 10.95, lng: 106.82, arrivedAt: '2027-01-04T06:40:00', completedAt: '2027-01-04T07:00:00' },
      { id: 8, number: 2, name: 'Bách Hoá Xanh Dĩ An', lat: 10.9, lng: 106.77 },
    ],
  }],
})
const READING = {
  tripId: 'TRIP-2027-3', location: { lat: 10.92, lng: 106.8, speedKmh: 40, heading: 270, recordedAt: '2027-01-04T07:20:00', source: 'GPS' },
  stops: [{ stopId: 8, number: 2, eta: '2027-01-04T08:10:00', deadline: '2027-01-04T09:30:00', deadlineStatus: 'OK' }], alerts: [], exceptions: [], routeLegs: [],
  refreshMs: 30_000, isMockResult: false,
}
const LIVE = envelope([READING])

const plan = (id: number, label: string, approved: boolean) => ({
  id, tripId: 1, jobUuid: 'job-1', vehicleId: 3, objective: null, candidateLabel: label, algorithmName: 'EP_DBLF', volumeUtilization: '0.6', approved, approvedByName: null,
  placements: [{
    id, packageId: 100 + id, packageCode: `PK-${id}`, posX: '0', posY: '0', posZ: '0', packedLength: '100', packedWidth: '100', packedHeight: '100', stopSequence: 1, weightKg: '20',
  }],
  unplaced: [],
})

const HEALTHY: FakeRoutes = {
  'GET /api/trips': ({ query }: FakeCall) => (query.status ? listed([]) : listed([PLANNED, LOADING, ON_ROAD])),
  'GET /api/warehouse/tasks': { body: TASKS },
  'GET /api/dispatcher/dashboard': { body: BOARD },
  'GET /api/trips/monitoring': { body: LIVE },
}

beforeEach(() => {
  sessionStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-01-04T07:30:00+07:00'))
  connectApiAuth(() => Promise.resolve('token-1'))
  signedInAs('dispatcher')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function open(path = '/san-kho') {
  const router = createMemoryRouter([{ path: '/san-kho', element: <DockYardPage /> }], { initialEntries: [path] })
  render(
    <I18nProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AuthProvider><RouterProvider router={router} /></AuthProvider>
      </QueryClientProvider>
    </I18nProvider>,
  )
  return { router, user: userEvent.setup() }
}

const WAIT = { timeout: 8_000 }
const rowOf = async (name: string) => within((await screen.findByRole('link', { name }, WAIT)).closest('li')!)

describe('Sân kho của máy chủ', () => {
  it('tiến độ xếp là số của kho, vị trí và giờ đến là số của giám sát; không MOCK RESULT', async () => {
    stubBackend(HEALTHY)
    open()
    expect(await (await rowOf('Tuyến Thủ Đức')).findByRole('progressbar', { name: 'Đã xếp 12 / 40 kiện' })).toHaveAttribute('aria-valuenow', '30')
    expect(await (await rowOf('Tuyến Biên Hoà')).findByText('Đã giao 1 / 2 điểm')).toBeVisible()
    expect(screen.queryByText('MOCK RESULT')).not.toBeInTheDocument()
    expect(screen.queryByText(/Chưa đọc được/)).not.toBeInTheDocument()
  })

  it('không có chuyến đang chạy thì không gọi giám sát; không có chuyến chờ kho thì không gọi kho', async () => {
    const { calls } = stubBackend({ ...HEALTHY, 'GET /api/trips': ({ query }: FakeCall) => (query.status ? listed([]) : listed([row(4, 'Tuyến Bến Cát', 'DELIVERED', '05:00')])) })
    open()
    await rowOf('Tuyến Bến Cát')
    expect([...new Set(calls.map((call) => call.path))]).toEqual(['/api/trips'])
  })

  it('kho và giám sát lỗi: sân vẫn đủ cửa, một dòng nói phần nào thiếu, "Đọc lại" chỉ hỏi lại nguồn lỗi', async () => {
    const routes: FakeRoutes = { ...HEALTHY, 'GET /api/warehouse/tasks': failing, 'GET /api/dispatcher/dashboard': failing, 'GET /api/trips/monitoring': failing }
    const { calls } = stubBackend(routes)
    const { user } = open()
    expect(await screen.findByText('Chưa đọc được tiến độ của kho và vị trí xe trên đường.', {}, WAIT)).toBeVisible()
    for (const name of ['Tuyến Dĩ An', 'Tuyến Thủ Đức', 'Tuyến Biên Hoà']) await rowOf(name)
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()

    Object.assign(routes, HEALTHY)
    const asked = calls.length
    await user.click(screen.getByRole('button', { name: 'Đọc lại' }))
    await waitFor(() => expect(screen.queryByText(/Chưa đọc được/)).not.toBeInTheDocument(), WAIT)
    expect(calls.slice(asked).map((call) => call.path).toSorted()).toEqual(['/api/dispatcher/dashboard', '/api/trips/monitoring', '/api/warehouse/tasks'])
    expect((await rowOf('Tuyến Thủ Đức')).getByRole('progressbar', { name: 'Đã xếp 12 / 40 kiện' })).toBeVisible()
  })

  it('không đọc được danh sách chuyến: nói lỗi kèm Thử lại, không hiện sân rỗng', async () => {
    const routes: FakeRoutes = { ...HEALTHY, 'GET /api/trips': failing }
    stubBackend(routes)
    const { user } = open()
    expect(await screen.findByRole('heading', { name: 'Không đọc được các chuyến trong ngày' }, WAIT)).toBeVisible()
    expect(screen.queryByText(/không có chuyến nào/)).not.toBeInTheDocument()
    Object.assign(routes, HEALTHY)
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))
    await rowOf('Tuyến Dĩ An')
  })
})

describe('mở một cửa của máy chủ', () => {
  it('phương án chờ duyệt: nút chính mở So sánh của đúng lần chạy; không gọi lệnh ghi nào', async () => {
    const { calls } = stubBackend({ ...HEALTHY, 'GET /api/trips/1/load-plans': { body: envelope({ approvedPlanId: null, plans: [plan(1, 'A', false), plan(2, 'B', false)] }) } })
    open('/san-kho?chuyen=TRIP-2027-1')
    const step = within(await screen.findByRole('region', { name: 'Việc tiếp theo' }, WAIT))
    expect(await step.findByRole('link', { name: 'So sánh phương án' }, WAIT)).toHaveAttribute('href', '/chuyen/TRIP-2027-1/so-sanh?lan-chay=job-1')
    expect(within(screen.getByRole('region', { name: 'Phương án xếp hàng' })).getAllByRole('listitem')).toHaveLength(2)
    expect(calls.every((call) => call.method === 'GET')).toBe(true)
  })

  it('chuyến chưa có phương án dẫn điều phối viên tới Thiết lập tối ưu', async () => {
    stubBackend({ ...HEALTHY, 'GET /api/trips/1/load-plans': { body: envelope({ approvedPlanId: null, plans: [] }) } })
    open('/san-kho?chuyen=TRIP-2027-1')
    const step = within(await screen.findByRole('region', { name: 'Việc tiếp theo' }, WAIT))
    expect(await step.findByRole('link', { name: 'Tới Thiết lập tối ưu' }, WAIT)).toHaveAttribute('href', '/chuyen/TRIP-2027-1/toi-uu')
  })

  it('điểm kế tiếp có hạn mà chưa có giờ đến: nói chưa biết, không coi là trễ', async () => {
    const stops = [{ stopId: 8, number: 2, deadline: '2027-01-04T09:30:00' }]
    stubBackend({ ...HEALTHY, 'GET /api/trips/monitoring': { body: envelope([{ ...READING, stops }]) } })
    open('/san-kho?chuyen=TRIP-2027-3')
    const road = within(await screen.findByRole('region', { name: 'Hành trình' }, WAIT))
    expect(await road.findByText('Chưa biết có kịp hạn', {}, WAIT)).toBeVisible()
    expect(road.queryByText(/Dự kiến|[Tt]rễ hạn/)).not.toBeInTheDocument()
  })

  it('đọc phương án lỗi: nói rõ, nút chính lùi về Chi tiết chuyến', async () => {
    stubBackend({ ...HEALTHY, 'GET /api/trips/1/load-plans': failing })
    open('/san-kho?chuyen=TRIP-2027-1')
    expect(await screen.findByText('Chưa đọc được phương án của chuyến.', {}, WAIT)).toBeVisible()
    expect(within(screen.getByRole('region', { name: 'Việc tiếp theo' })).getByRole('link', { name: 'Mở chi tiết chuyến' })).toHaveAttribute('href', '/chuyen/TRIP-2027-1')
  })
})
