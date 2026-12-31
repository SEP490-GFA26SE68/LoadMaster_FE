import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeCall, type FakeReply, type FakeRoutes } from '@/test/fake-backend'
import { excluded, LIGHT, MEDIUM, suggested, suggestionsBody, VAN, vehicleConfig } from '@/test/vehicle-suggestions'
import { TripFormPage } from './TripFormPage'

vi.mock('@/features/auth/AuthProvider', () => ({ useAuthSafe: () => ({ user: { id: '7', companyId: '1', role: 'dispatcher' } }) }))

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips', 'companies']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips' || feature === 'companies',
}))

/**
 * `/chuyen/moi` bản máy chủ có gợi ý xe (Review 3 giai đoạn 5): kho → yêu cầu giao và thứ tự → xe gợi ý → tạo chuyến kèm yêu cầu giao.
 * Máy chủ cũ (chưa có endpoint gợi ý) giữ form cũ.
 */
const flatPage = (data: readonly unknown[]) => ({ success: true, data, page: 0, size: 100, totalElements: data.length, totalPages: 1, last: true })
const WAREHOUSE = {
  id: 101, companyId: 1, warehouseName: 'Kho Tân Bình', address: '12 Cộng Hoà, Tân Bình', latitude: 10.8, longitude: 106.65, region: 'I',
  isDefault: true, isActive: true, createdAt: '2026-01-01T00:00:00', updatedAt: '2026-01-01T00:00:00',
}

function requirement(id: number, extra: Record<string, unknown> = {}) {
  return {
    id, companyId: 1, region: 'I', customerId: 12, customerName: `Khách ${id}`, destination: `Điểm đến ${id}`, destinationLat: null, destinationLng: null,
    deadline: '2099-12-31T17:00:00', priority: 'NORMAL', status: 'PENDING', expectedPackageCount: 3, receivedPackageCount: 3, packageIds: [1, 2, 3],
    tripId: null, tripCode: null, createdBy: 8, createdAt: '2026-11-11T08:00:00', note: null, ...extra,
  }
}

const REQUIREMENTS = [
  requirement(9),
  requirement(3),
  requirement(5, { receivedPackageCount: 1, packageIds: [7] }),
  requirement(8, { region: 'II' }),
]

/** Phản hồi gợi ý theo danh sách yêu cầu; danh sách rỗng bị từ chối như máy chủ. */
function suggestionRoute(reply: (ids: readonly number[]) => FakeReply) {
  return (call: FakeCall): FakeReply => {
    const ids = (call.body as { requirementIds: number[] }).requirementIds
    return ids.length === 0 ? { status: 400, body: { success: false, code: 'INVALID_INPUT', message: 'x' } } : reply(ids)
  }
}

function routes(extra: FakeRoutes = {}): FakeRoutes {
  return {
    'GET /api/company-warehouses': { body: envelope([WAREHOUSE]) },
    'GET /api/company-warehouses/trip-destinations': { body: envelope([{ id: 202, warehouseName: 'Kho đích Đà Nẵng', region: 'III' }]) },
    'GET /api/vehicles/departure-choices': { body: flatPage([]) },
    'GET /api/vehicle-types': { body: flatPage([]) },
    'GET /api/trips/driver-options': { body: envelope([{ id: 7, fullName: 'Trần Văn Tài' }]) },
    'GET /api/delivery-requirements': { body: flatPage(REQUIREMENTS) },
    'POST /api/trips': { body: envelope({ id: 77, tripCode: 'TRIP-2027-0077', tripName: 'Chuyến sáng', status: 'DRAFT' }) },
    ...extra,
  }
}

function renderCreate() {
  const router = createMemoryRouter(
    [
      { path: '/chuyen/moi', element: <TripFormPage /> },
      { path: '/chuyen/:tripId', element: <p>Chi tiết chuyến của máy chủ</p> },
      { path: '/chuyen', element: <p>Danh sách chuyến</p> },
    ],
    { initialEntries: ['/chuyen/moi'] },
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <I18nProvider>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  )
  return { user: userEvent.setup(), router }
}

const suggestionCalls = (calls: readonly FakeCall[]) => calls
  .filter((call) => call.method === 'POST' && call.path === '/api/trips/vehicle-suggestions')
  .map((call) => (call.body as { requirementIds: number[] }).requirementIds)

/** Giờ xuất phát của từng lượt hỏi gợi ý; `undefined` là thân không có trường này. */
const askedDepartures = (calls: readonly FakeCall[]) => calls
  .filter((call) => call.method === 'POST' && call.path === '/api/trips/vehicle-suggestions')
  .map((call) => (call.body as { departureTime?: string }).departureTime)

/** Trùng lịch với một chuyến khác xuất phát cùng ngày, như máy chủ trả. */
const CLASH = { scheduleConflicts: [{ tripCode: 'TRIP-77', departureTime: '2027-01-12T14:00:00' }] }
const CLASH_TEXT = 'Trùng lịch: chuyến TRIP-77 xuất phát 14:00 ngày 12/01/2027.'

async function pickRequirements(user: ReturnType<typeof userEvent.setup>, ids: readonly string[]) {
  for (const id of ids) await user.click(await screen.findByRole('checkbox', { name: `Chọn yêu cầu ${id}` }))
}

const vehicleList = () => screen.findByRole('radiogroup', { name: 'Xe gợi ý' }, { timeout: 4000 })
const rowOf = (vehicleId: number) => document.querySelector(`[data-vehicle-suggestion="${vehicleId}"]`) as HTMLElement

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
  window.matchMedia ??= (query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('lists only ready waiting requirements of the warehouse region; the chosen ones are ordered with up / down', async () => {
  stubBackend(routes({ 'POST /api/trips/vehicle-suggestions': suggestionRoute(() => ({ body: envelope(suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED' })])) })) }))
  const { user } = renderCreate()
  expect(await screen.findByRole('checkbox', { name: 'Chọn yêu cầu 9' })).toBeEnabled()
  // Chưa đủ kiện: mờ kèm lý do; vùng khác: không có
  expect(screen.getByRole('checkbox', { name: 'Chọn yêu cầu 5' })).toBeDisabled()
  expect(screen.getByText('Chưa đủ kiện (1 / 3) — chưa chọn được.')).toBeInTheDocument()
  expect(screen.queryByRole('checkbox', { name: 'Chọn yêu cầu 8' })).not.toBeInTheDocument()

  await pickRequirements(user, ['9', '3'])
  await user.click(screen.getByRole('button', { name: 'Đưa yêu cầu 3 lên trước' }))
  const order = [...document.querySelectorAll('[data-chosen-requirement]')].map((node) => node.getAttribute('data-chosen-requirement'))
  expect(order).toStrictEqual(['3', '9'])
  expect(screen.getByRole('button', { name: 'Đưa yêu cầu 3 lên trước' })).toBeDisabled()
})

test('preselects the smallest vehicle that fits, dims excluded vehicles with written reasons, and creates the trip with the requirements in order', async () => {
  const BUSY = vehicleConfig(24, 'Hino 500', '51D-400.04', [620, 235, 240], 8000)
  const AWAY = vehicleConfig(25, 'Isuzu NQR', '51D-500.05', [600, 220, 220], 5500)
  const SHORT = vehicleConfig(26, 'Kia K250', '51D-600.06', [350, 170, 170], 2400)
  const TINY = vehicleConfig(27, 'Tata Super Ace', '51D-700.07', [220, 140, 120], 900)
  const NARROW = vehicleConfig(28, 'Thaco Towner', '51D-800.08', [260, 140, 130], 1200)
  const { calls } = stubBackend(routes({
    'POST /api/trips/vehicle-suggestions': suggestionRoute(() => ({
      body: envelope(suggestionsBody([
        suggested(LIGHT, { result: 'RECOMMENDED' }),
        suggested(MEDIUM),
        excluded(SHORT, [{ code: 'PACKING_SHORT', params: { placed: 21, total: 24 } }]),
        excluded(BUSY, [{ code: 'VEHICLE_BUSY', params: { tripCode: 'TRIP-2027-0042' } }]),
        excluded(AWAY, [{ code: 'VEHICLE_NOT_AT_WAREHOUSE', params: {} }]),
        excluded(VAN, [
          { code: 'CARGO_WEIGHT_EXCEEDED', params: { totalKg: 1850, maxPayloadKg: 1000, overKg: 850 } },
          { code: 'CARGO_VOLUME_EXCEEDED', params: { totalCm3: 9_600_000, cargoCm3: 5_040_000 } },
        ]),
        excluded(TINY, [{ code: 'CARGO_TOO_LARGE', params: { count: 1, packageIds: ['PK-0042'] } }, { code: 'RULE_FROM_THE_FUTURE' }]),
        excluded(NARROW, [{ code: 'PACKING_CANNOT_FIT' }], { placed: 0, total: 24 }),
      ])),
    })),
  }))
  const { user, router } = renderCreate()
  await pickRequirements(user, ['9', '3'])
  await user.click(screen.getByRole('button', { name: 'Đưa yêu cầu 3 lên trước' }))

  const list = await vehicleList()
  expect(within(list).getByRole('radio', { name: 'Isuzu QKR · 51D-200.02' })).toBeChecked()
  expect(rowOf(22)).toHaveTextContent('Nhỏ nhất xếp thử đủ')
  expect(rowOf(22)).toHaveTextContent('Xếp 24/24 kiện · hàng chiếm 61,8% thể tích')
  expect(rowOf(23)).toHaveTextContent('Xếp 24/24 kiện · hàng chiếm 38,2% thể tích')
  expect(screen.getByText(/^Xe có nhãn "Nhỏ nhất xếp thử đủ" là xe nhỏ nhất chở hết hàng trong các xe rảnh ở kho đã xếp thử/)).toBeInTheDocument()
  expect(screen.getByText('Hàng: 24 kiện · 1.850 kg · 9,6 m³')).toBeInTheDocument()

  for (const id of [24, 25, 26, 21, 27, 28]) expect(within(rowOf(id)).getByRole('radio')).toBeDisabled()
  expect(rowOf(26)).toHaveTextContent('Xếp thử không đủ: xếp 21/24 kiện.')
  // Xe bị loại: số kiện chỉ nằm ở lý do, không nói hai lần
  expect(document.querySelectorAll('[data-trial-fill]')).toHaveLength(2)
  expect(rowOf(24)).toHaveTextContent('Đang phục vụ chuyến TRIP-2027-0042.')
  expect(rowOf(25)).toHaveTextContent('Không ở kho xuất phát.')
  expect(rowOf(21)).toHaveTextContent('Hàng nặng 1.850 kg, vượt tải trọng 1.000 kg.')
  expect(rowOf(21)).toHaveTextContent('Hàng 9,6 m³ lớn hơn thể tích thùng 5,0 m³.')
  expect(rowOf(27)).toHaveTextContent('1 kiện không lọt cửa hoặc lòng thùng ở mọi hướng đặt: PK-0042.')
  expect(rowOf(28)).toHaveTextContent('Chắc chắn không chở được hết hàng (kích thước, khối lượng hoặc vật cản trong thùng).')
  expect(rowOf(28)).not.toHaveTextContent('Xếp thử')
  // Mã lý do lạ: một câu chung, không bao giờ mã thô
  expect(rowOf(27)).toHaveTextContent('Không chọn được xe này lúc này.')
  expect(document.body).not.toHaveTextContent('RULE_FROM_THE_FUTURE')

  expect(suggestionCalls(calls).at(-1)).toStrictEqual([3, 9])

  await user.type(screen.getByRole('textbox', { name: 'Tên chuyến' }), 'Chuyến sáng')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Chọn kho đích' }), '202')
  await user.click(screen.getByRole('button', { name: 'Tạo chuyến' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/chuyen/77'))
  const created = calls.find((call) => call.method === 'POST' && call.path === '/api/trips')
  expect(created?.body).toMatchObject({ vehicleId: 22, originWarehouseId: 101, destinationWarehouseId: 202, requirementIds: [3, 9] })
})

test('"cannot fit" and "not found yet" are two different sentences; "not found" keeps layer-1 vehicles selectable without a preselection', async () => {
  let verdict = 'CANNOT_FIT'
  stubBackend(routes({
    'POST /api/trips/vehicle-suggestions': suggestionRoute(() => ({
      body: envelope(verdict === 'CANNOT_FIT'
        ? suggestionsBody([excluded(VAN, [{ code: 'CARGO_WEIGHT_EXCEEDED', params: { totalKg: 1850, maxPayloadKg: 1000 } }])], { verdict, recommendedVehicleId: null })
        : suggestionsBody([suggested(LIGHT, { result: 'SHORT', placed: 22, total: 24 })], { verdict, recommendedVehicleId: null })),
    })),
  }))
  const { user } = renderCreate()
  await pickRequirements(user, ['9'])
  await vehicleList()
  expect(screen.getByText(/^Chắc chắn không vừa/)).toBeInTheDocument()
  expect(within(rowOf(21)).getByRole('radio')).toBeDisabled()

  verdict = 'NOT_FOUND'
  await pickRequirements(user, ['3'])
  await waitFor(() => expect(screen.getByText(/^Chưa tìm ra xe xếp đủ/)).toBeInTheDocument(), { timeout: 4000 })
  const radio = within(rowOf(22)).getByRole('radio')
  expect(radio).toBeEnabled()
  expect(radio).not.toBeChecked()
  expect(rowOf(22)).toHaveTextContent('Xếp thử thiếu')
  expect(rowOf(22)).toHaveTextContent('Xếp 22/24 kiện')
  expect(rowOf(22)).not.toHaveTextContent('thể tích')
})

test('without packing (UNCHECKED) the smallest layer-1 vehicle is preselected and the screen says it was not packed', async () => {
  stubBackend(routes({
    'POST /api/trips/vehicle-suggestions': suggestionRoute(() => ({
      body: envelope(suggestionsBody([suggested(LIGHT, { result: 'NOT_TRIED', placed: null, total: null }), suggested(MEDIUM, { result: 'NOT_TRIED', placed: null, total: null })],
        { verdict: 'UNCHECKED', packingChecked: false, recommendedVehicleId: null })),
    })),
  }))
  const { user } = renderCreate()
  await pickRequirements(user, ['9'])
  const list = await vehicleList()
  expect(screen.getByText(/^Chưa xếp thử: hệ thống mới kiểm/)).toBeInTheDocument()
  expect(within(list).getByRole('radio', { name: 'Isuzu QKR · 51D-200.02' })).toBeChecked()
  expect(rowOf(22)).toHaveTextContent('Chưa xếp thử')
  expect(document.querySelector('[data-trial-fill]')).toBeNull()
})

test("the user's own vehicle is dropped with a sentence when the new list no longer allows it — no other vehicle is picked instead", async () => {
  stubBackend(routes({
    'POST /api/trips/vehicle-suggestions': suggestionRoute((ids) => ({
      body: envelope(ids.length === 1
        ? suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED' }), suggested(MEDIUM)])
        // Xe người dùng chọn vừa nhận chuyến khác
        : suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED' }), excluded(MEDIUM, [{ code: 'VEHICLE_BUSY', params: { tripCode: 'TRIP-2027-0050' } }])])),
    })),
  }))
  const { user } = renderCreate()
  await pickRequirements(user, ['9'])
  const list = await vehicleList()
  expect(within(list).getByRole('radio', { name: 'Isuzu QKR · 51D-200.02' })).toBeChecked()
  await user.click(within(list).getByRole('radio', { name: 'Hino 300 · 51D-300.03' }))
  await pickRequirements(user, ['3'])
  expect(await screen.findByText('Xe Hino 300 · 51D-300.03 bạn đã chọn không còn chọn được với lựa chọn mới. Chọn lại xe.', undefined, { timeout: 4000 })).toBeInTheDocument()
  expect(within(rowOf(23)).getByRole('radio')).toBeDisabled()
  expect(rowOf(23)).toHaveTextContent('Đang phục vụ chuyến TRIP-2027-0050.')
  // Không tự chọn xe khác thay xe người dùng đã chọn
  expect(within(rowOf(22)).getByRole('radio')).not.toBeChecked()
})

test('a server refusal of the vehicle at creation shows the reasons, not a raw code', async () => {
  stubBackend(routes({
    'POST /api/trips/vehicle-suggestions': suggestionRoute(() => ({ body: envelope(suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED' })])) })),
    'POST /api/trips': {
      status: 409,
      body: { success: false, code: 'VEHICLE_CANNOT_CARRY_CARGO', message: 'x', errors: { issues: [{ code: 'CARGO_WEIGHT_EXCEEDED', params: { totalKg: 2600, maxPayloadKg: 2500 } }] } },
    },
  }))
  const { user } = renderCreate()
  await pickRequirements(user, ['9'])
  await vehicleList()
  await user.type(screen.getByRole('textbox', { name: 'Tên chuyến' }), 'Chuyến sáng')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Chọn kho đích' }), '202')
  await user.click(screen.getByRole('button', { name: 'Tạo chuyến' }))
  expect(await screen.findByText('Không dùng được xe này:')).toBeInTheDocument()
  expect(screen.getByText('Hàng nặng 2.600 kg, vượt tải trọng 2.500 kg.')).toBeInTheDocument()
  expect(document.body).not.toHaveTextContent('VEHICLE_CANNOT_CARRY_CARGO')
})

test('opening the screen asks for no vehicle suggestion until a requirement is chosen', async () => {
  const { calls } = stubBackend(routes({ 'POST /api/trips/vehicle-suggestions': suggestionRoute(() => ({ body: envelope(suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED' })])) })) }))
  const { user } = renderCreate()
  await screen.findByRole('checkbox', { name: 'Chọn yêu cầu 9' })
  expect(suggestionCalls(calls)).toStrictEqual([])
  await pickRequirements(user, ['9'])
  await vehicleList()
  expect(suggestionCalls(calls)).toStrictEqual([[9]])
})

test('a vehicle with a schedule conflict is not preselected while another one fits, but can still be chosen', async () => {
  stubBackend(routes({
    'POST /api/trips/vehicle-suggestions': suggestionRoute(() => ({
      body: envelope(suggestionsBody([suggested(MEDIUM, { result: 'RECOMMENDED' }), suggested(LIGHT, CLASH)], { recommendedVehicleId: 23 })),
    })),
  }))
  const { user } = renderCreate()
  await pickRequirements(user, ['9'])
  const list = await vehicleList()
  expect(within(list).getByRole('radio', { name: 'Hino 300 · 51D-300.03' })).toBeChecked()
  expect(screen.getByText(/^Có xe nhỏ hơn nhưng trùng lịch/)).toBeInTheDocument()
  const clashing = within(list).getByRole('radio', { name: 'Isuzu QKR · 51D-200.02' })
  expect(clashing).toHaveAccessibleDescription(CLASH_TEXT)
  await user.click(clashing)
  expect(clashing).toBeChecked()
})

test('every vehicle that fits has a schedule conflict: the smallest is still preselected, with the warning', async () => {
  stubBackend(routes({
    'POST /api/trips/vehicle-suggestions': suggestionRoute(() => ({
      body: envelope(suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED', ...CLASH }), suggested(MEDIUM, CLASH)])),
    })),
  }))
  const { user } = renderCreate()
  await pickRequirements(user, ['9'])
  const radio = within(await vehicleList()).getByRole('radio', { name: 'Isuzu QKR · 51D-200.02' })
  expect(radio).toBeChecked()
  expect(radio).toHaveAccessibleDescription(CLASH_TEXT)
  expect(rowOf(22)).toHaveTextContent('Nhỏ nhất xếp thử đủ')
})

test('a trip without a departure time is only noted, not a schedule conflict', async () => {
  stubBackend(routes({
    'POST /api/trips/vehicle-suggestions': suggestionRoute(() => ({
      body: envelope(suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED', scheduleUnknown: ['TRIP-80'] }), suggested(MEDIUM)])),
    })),
  }))
  const { user } = renderCreate()
  await pickRequirements(user, ['9'])
  await vehicleList()
  expect(within(rowOf(22)).getByRole('radio')).toBeChecked()
  expect(rowOf(22)).toHaveTextContent('Chưa rõ giờ xuất phát của chuyến TRIP-80 đang gắn xe này.')
  expect(rowOf(22)).not.toHaveTextContent('Trùng lịch')
})

test("changing the departure time asks again; the user's own vehicle stays chosen and gets the warning on its row", async () => {
  const atTwo = (call: FakeCall) => (call.body as { departureTime?: string }).departureTime?.endsWith('T14:00:00') === true
  const { calls } = stubBackend(routes({
    'POST /api/trips/vehicle-suggestions': (call) => ({
      body: envelope(suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED' }), suggested(MEDIUM, atTwo(call) ? CLASH : {})])),
    }),
  }))
  const { user } = renderCreate()
  await pickRequirements(user, ['9'])
  await user.click(within(await vehicleList()).getByRole('radio', { name: 'Hino 300 · 51D-300.03' }))
  expect(rowOf(23)).not.toHaveTextContent('Trùng lịch')
  expect(askedDepartures(calls)).toStrictEqual([expect.stringMatching(/^\d{4}-\d{2}-\d{2}T08:00:00$/)])

  const time = screen.getByRole('textbox', { name: 'Giờ xuất phát' })
  await user.clear(time)
  await user.type(time, '14:00')
  await waitFor(() => expect(askedDepartures(calls).at(-1)).toMatch(/T14:00:00$/), { timeout: 4000 })
  const chosen = within(await vehicleList()).getByRole('radio', { name: 'Hino 300 · 51D-300.03' })
  expect(chosen).toBeChecked()
  expect(chosen).toHaveAccessibleDescription(CLASH_TEXT)
})

test('without a departure time the suggestions are still asked for, without that field', async () => {
  const { calls } = stubBackend(routes({
    'POST /api/trips/vehicle-suggestions': suggestionRoute(() => ({ body: envelope(suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED' })])) })),
  }))
  const { user } = renderCreate()
  await user.clear(await screen.findByRole('textbox', { name: 'Giờ xuất phát' }))
  await pickRequirements(user, ['9'])
  await vehicleList()
  expect(askedDepartures(calls)).toStrictEqual([undefined])
})

test('an old server without the suggestion endpoint falls back to the old form with the vehicle select', async () => {
  stubBackend(routes())
  const { user } = renderCreate()
  await pickRequirements(user, ['9'])
  expect(await screen.findByRole('combobox', { name: 'Xe' }, { timeout: 4000 })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Yêu cầu giao' })).not.toBeInTheDocument()
})
