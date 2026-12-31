import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, page, stubBackend, type FakeRoutes } from '@/test/fake-backend'
import { excluded, LIGHT, MEDIUM, suggested, suggestionsBody, VAN, vehicleConfig } from '@/test/vehicle-suggestions'
import { ChangeVehicleDialog } from './ChangeVehicleDialog'
import { PlanComparisonPage } from './PlanComparisonPage'
import { TripVehicleSuggestionCard } from './TripVehicleSuggestionCard'
import type { TripDetailApiResponse } from './trips-api'

const USER = { id: '7', companyId: '1', role: 'dispatcher' }
vi.mock('@/features/auth/AuthProvider', () => ({ useAuthSafe: () => ({ user: USER }), useAuth: () => ({ user: USER }) }))

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

/**
 * Gợi ý xe ngoài màn lập chuyến (Review 3 giai đoạn 5): đề nghị đổi xe ở So sánh của lần chạy (xe nhỏ hơn cũng xếp đủ, xe lớn hơn kế tiếp khi
 * thiếu kiện), thẻ "Gợi ý xe" của Chi tiết chuyến, và hộp Đổi xe bản máy chủ đọc gợi ý xe.
 */
const TRIP: TripDetailApiResponse = {
  originWarehouseId: 101, id: 42, tripCode: 'TRIP-42', tripName: 'Tân Bình – Quận 7', companyId: 1, vehicleId: 23, vehicleName: 'Hino 300',
  licensePlate: '51D-300.03', driverId: null, driverName: null, createdByDispatcherId: 3, departureTime: '2027-01-12 08:30:00',
  originName: 'Kho Tân Bình', originAddress: '12 Cộng Hoà, Tân Bình', originLatitude: 10.8, originLongitude: 106.65,
  status: 'PLANNED', createdAt: '2027-01-10T09:00:00',
}

/** Trùng lịch với một chuyến khác xuất phát cùng ngày, như máy chủ trả. */
const CLASH = { scheduleConflicts: [{ tripCode: 'TRIP-77', departureTime: '2027-01-12T14:00:00' }] }
const CLASH_TEXT = 'Trùng lịch: chuyến TRIP-77 xuất phát 14:00 ngày 12/01/2027.'

const box = (id: number, x: string) => ({
  id, packageId: 100 + id, packageCode: `PK-${id}`, posX: x, posY: '0', posZ: '0', packedLength: '100', packedWidth: '100', packedHeight: '100',
  stopSequence: 1, weightKg: '20',
})

const plan = (id: number, label: string, extra: object = {}) => ({
  id, tripId: 42, jobUuid: 'job-1', vehicleId: 23, objective: null, candidateLabel: label, algorithmName: 'EP_DBLF', computationMs: null,
  volumeUtilization: '0.6', weightUtilization: null, approved: false, approvedByName: null,
  placements: [box(1, '0'), box(2, '100')], unplaced: [], ...extra,
})

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })

function renderWith(node: ReactNode, path = '/') {
  render(
    <QueryClientProvider client={client()}>
      <I18nProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/chuyen/:tripId/so-sanh" element={node} />
            <Route path="*" element={node} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

function comparisonRoutes(job: object, plans: readonly object[], extra: FakeRoutes = {}): FakeRoutes {
  return {
    'GET /api/trips': { body: envelope(page([{ id: 42, tripCode: 'TRIP-42' }])) },
    'GET /api/trips/42/detail': { body: envelope({ trip: TRIP, stops: [] }) },
    'GET /api/trips/optimization-jobs/job-1': { body: envelope({ jobId: 'job-1', status: 'COMPLETED', ...job }) },
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope(plans) },
    'PATCH /api/trips/42': { body: envelope(TRIP) },
    ...extra,
  }
}

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
  window.matchMedia ??= (query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('So sánh của lần chạy', () => {
  test('a smaller vehicle that also fits: block with name and n / n, switching asks first and says the plan goes stale', async () => {
    const { calls } = stubBackend(comparisonRoutes(
      { smallerVehicle: { vehicleId: 22, vehicleName: 'Isuzu QKR', licensePlate: '51D-200.02', placed: 2, total: 2 } },
      [plan(1, 'A'), plan(2, 'B'), plan(3, 'C')],
    ))
    const user = renderWith(<PlanComparisonPage />, '/chuyen/TRIP-42/so-sanh?lan-chay=job-1')
    const block = await screen.findByText('Xe nhỏ hơn cũng xếp đủ', undefined, { timeout: 3000 })
    expect(block.closest('[role="status"]')).toHaveTextContent('Isuzu QKR · 51D-200.02 xếp đủ 2 / 2 kiện khi lần chạy này tìm thêm trên xe đó.')

    await user.click(screen.getByRole('button', { name: 'Đổi sang xe Isuzu QKR · 51D-200.02' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Đổi sang xe Isuzu QKR · 51D-200.02?' }))
    expect(dialog.getByText('Phương án hiện tại của chuyến sẽ lỗi thời: phải chạy lại tối ưu trên xe mới rồi duyệt.')).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Đổi xe' }))
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toStrictEqual({ vehicleId: 22 }))
  })

  test('a smaller vehicle with a schedule conflict: the warning is in the block and in the question, switching stays possible', async () => {
    stubBackend(comparisonRoutes(
      { smallerVehicle: { vehicleId: 22, vehicleName: 'Isuzu QKR', licensePlate: '51D-200.02', placed: 2, total: 2, ...CLASH } },
      [plan(1, 'A')],
    ))
    const user = renderWith(<PlanComparisonPage />, '/chuyen/TRIP-42/so-sanh?lan-chay=job-1')
    const block = await screen.findByText('Xe nhỏ hơn cũng xếp đủ', undefined, { timeout: 3000 })
    expect(block.closest('[role="status"]')).toHaveTextContent(CLASH_TEXT)
    await user.click(screen.getByRole('button', { name: 'Đổi sang xe Isuzu QKR · 51D-200.02' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Đổi sang xe Isuzu QKR · 51D-200.02?' }))
    expect(dialog.getByText(CLASH_TEXT)).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Đổi xe' })).toBeEnabled()
  })

  test('the best plan is short: offers the next larger selectable vehicle from the trip suggestions (G11)', async () => {
    stubBackend(comparisonRoutes({}, [plan(1, 'A', { placements: [box(1, '0')], unplaced: [{ packageId: 102, packageCode: 'PK-2' }] })], {
      'GET /api/trips/42/vehicle-suggestions': {
        body: envelope(suggestionsBody([
          suggested(LIGHT, { result: 'SHORT', placed: 1, total: 2 }),
          suggested(MEDIUM, { current: true, result: 'SHORT', placed: 1, total: 2 }),
          suggested({ ...MEDIUM, vehicleId: 24, vehicleName: 'Hino 500', licensePlate: '51D-400.04', innerLength: 620, innerWidth: 235, innerHeight: 240, maxPayloadKg: 8000 }, { result: 'NOT_TRIED' }),
        ], { verdict: 'NOT_FOUND', recommendedVehicleId: null })),
      },
    }))
    renderWith(<PlanComparisonPage />, '/chuyen/TRIP-42/so-sanh?lan-chay=job-1')
    const title = await screen.findByText('Phương án tốt nhất còn thiếu kiện', undefined, { timeout: 3000 })
    expect(title.closest('[role="status"]')).toHaveTextContent('Phương án đầy nhất xếp được 1 / 2 kiện. Xe lớn hơn kế tiếp chọn được: Hino 500 · 51D-400.04')
    expect(screen.getByRole('button', { name: 'Đổi sang xe Hino 500 · 51D-400.04' })).toBeInTheDocument()
  })

  test('no block when the plans are stale or every package is placed without a smaller vehicle', async () => {
    const { calls } = stubBackend(comparisonRoutes({}, [plan(1, 'A', { stale: true })]))
    renderWith(<PlanComparisonPage />, '/chuyen/TRIP-42/so-sanh?lan-chay=job-1')
    await screen.findByRole('heading', { name: 'Phương án A' })
    expect(screen.queryByText('Xe nhỏ hơn cũng xếp đủ')).not.toBeInTheDocument()
    expect(calls.some((call) => call.path.endsWith('/vehicle-suggestions'))).toBe(false)
  })
})

describe('Thẻ "Gợi ý xe" của Chi tiết chuyến', () => {
  test('the current vehicle is the smallest that fits: one line, no change button', async () => {
    stubBackend({
      'GET /api/trips/42/vehicle-suggestions': { body: envelope(suggestionsBody([suggested(MEDIUM, { current: true, result: 'RECOMMENDED' })], { recommendedVehicleId: 23 })) },
    })
    renderWith(<TripVehicleSuggestionCard tripId="42" />)
    expect(await screen.findByText('Xe đang dùng là xe nhỏ nhất xếp đủ hàng trong các xe đã xếp thử.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Đổi xe' })).not.toBeInTheDocument()
  })

  test('a smaller vehicle fits: names it and opens the change dialog, which reads the same suggestions', async () => {
    stubBackend({
      'GET /api/trips/42/vehicle-suggestions': {
        body: envelope(suggestionsBody([suggested(LIGHT, { result: 'RECOMMENDED' }), suggested(MEDIUM, { current: true })], { recommendedVehicleId: 22 })),
      },
      'PATCH /api/trips/42': { body: envelope(TRIP) },
    })
    const user = renderWith(<TripVehicleSuggestionCard tripId="42" />)
    expect(await screen.findByText('Xe nhỏ nhất xếp đủ hàng trong các xe rảnh đã xếp thử: Isuzu QKR · 51D-200.02.')).toBeInTheDocument()
    expect(screen.getByText('Xe đang dùng cũng xếp đủ nhưng lớn hơn xe này.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Đổi xe' }))
    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByRole('radio', { name: 'Hino 300 · 51D-300.03' })).toBeDisabled()
    expect(dialog.getByText('Xe đang dùng cho chuyến này.')).toBeInTheDocument()
  })

  test('the current vehicle has a schedule conflict and another vehicle does not: warning on the current one, button to change', async () => {
    stubBackend({
      'GET /api/trips/42/vehicle-suggestions': {
        body: envelope(suggestionsBody([suggested(MEDIUM, { result: 'RECOMMENDED' }), suggested(LIGHT, { current: true, ...CLASH })], { recommendedVehicleId: 23 })),
      },
    })
    renderWith(<TripVehicleSuggestionCard tripId="42" />)
    expect(await screen.findByText('Xe nhỏ nhất xếp đủ hàng trong các xe rảnh đã xếp thử: Hino 300 · 51D-300.03.')).toBeInTheDocument()
    expect(screen.getByText(CLASH_TEXT)).toBeInTheDocument()
    expect(document.querySelector('[data-recommended-vehicle="23"]')).not.toHaveTextContent('Trùng lịch')
    // Xe đang dùng nhỏ hơn xe đề xuất: không nói "lớn hơn cần thiết", và "nhỏ nhất" được giải thích
    expect(screen.getByText('Xe đang dùng xếp đủ hàng của chuyến.')).toBeInTheDocument()
    expect(screen.getByText(/^Có xe nhỏ hơn nhưng trùng lịch/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đổi xe' })).toBeInTheDocument()
  })

  test('every vehicle has a schedule conflict: the current one stays the smallest, with its warning and no button', async () => {
    stubBackend({
      'GET /api/trips/42/vehicle-suggestions': {
        body: envelope(suggestionsBody([suggested(LIGHT, { current: true, result: 'RECOMMENDED', ...CLASH }), suggested(MEDIUM, CLASH)])),
      },
    })
    renderWith(<TripVehicleSuggestionCard tripId="42" />)
    expect(await screen.findByText('Xe đang dùng là xe nhỏ nhất xếp đủ hàng trong các xe đã xếp thử.')).toBeInTheDocument()
    expect(screen.getByText(CLASH_TEXT)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Đổi xe' })).not.toBeInTheDocument()
  })

  /** Xếp thử nhanh không ra xe nào xếp đủ: xe đang dùng thiếu, một xe lớn hơn chưa thử. */
  const NOT_FOUND = envelope(suggestionsBody([
    suggested(LIGHT, { current: true, result: 'SHORT', placed: 20 }),
    suggested(MEDIUM, { result: 'NOT_TRIED', placed: null, total: null }),
  ], { verdict: 'NOT_FOUND', recommendedVehicleId: null }))
  const loadPlans = (...plans: readonly object[]) => ({ body: envelope({ approvedPlanId: null, plans }) })

  test('the current vehicle already has a full plan: the quick trial does not contradict it', async () => {
    stubBackend({
      'GET /api/trips/42/vehicle-suggestions': { body: NOT_FOUND },
      'GET /api/trips/42/load-plans': loadPlans(plan(501, 'A', { vehicleId: 22, complete: true, approved: true })),
    })
    renderWith(<TripVehicleSuggestionCard tripId="42" />)
    expect(await screen.findByText('Xe đang dùng đã có phương án xếp đủ hàng của chuyến.')).toBeInTheDocument()
    expect(screen.queryByText(/Chưa tìm ra xe xếp đủ|Xe đang dùng xếp thử được/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Đổi xe' })).not.toBeInTheDocument()
  })

  test('a full plan on another vehicle, a stale one or a short one does not count', async () => {
    stubBackend({
      'GET /api/trips/42/vehicle-suggestions': { body: NOT_FOUND },
      'GET /api/trips/42/load-plans': loadPlans(
        plan(501, 'A', { vehicleId: 23, complete: true }),
        plan(502, 'B', { vehicleId: 22, complete: true, stale: true }),
        plan(503, 'C', { vehicleId: 22, complete: false }),
      ),
    })
    renderWith(<TripVehicleSuggestionCard tripId="42" />)
    expect(await screen.findByText('Xe đang dùng xếp thử được 20/24 kiện.')).toBeInTheDocument()
    expect(screen.getByText(/Chưa tìm ra xe xếp đủ/)).not.toHaveTextContent(/gói/)
    expect(screen.queryByText('Xe đang dùng đã có phương án xếp đủ hàng của chuyến.')).not.toBeInTheDocument()
  })

  test('an old server (old body) shows no card', async () => {
    const { calls } = stubBackend({ 'GET /api/trips/42/vehicle-suggestions': { body: envelope({ current: null, smaller: null, larger: null }) } })
    renderWith(<TripVehicleSuggestionCard tripId="42" />)
    await waitFor(() => expect(calls.filter((call) => call.path.endsWith('/vehicle-suggestions'))).toHaveLength(1))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Gợi ý xe' })).not.toBeInTheDocument())
    expect(screen.queryByText('Đang xếp thử hàng trên các xe rảnh…')).not.toBeInTheDocument()
  })
})

describe('Hộp Đổi xe bản máy chủ', () => {
  test('lists the suggested vehicles in server order with the "smallest that fits" tag; a server refusal lists its reasons', async () => {
    const { calls } = stubBackend({
      'GET /api/trips/42/vehicle-suggestions': {
        body: envelope(suggestionsBody([
          suggested(LIGHT, { result: 'RECOMMENDED' }),
          suggested(MEDIUM, { current: true }),
          excluded(VAN, [{ code: 'CARGO_WEIGHT_EXCEEDED', params: { totalKg: 1850, maxPayloadKg: 1000 } }]),
        ])),
      },
      'PATCH /api/trips/42': {
        status: 409,
        body: { success: false, code: 'VEHICLE_CANNOT_CARRY_CARGO', message: 'x', errors: { issues: [{ code: 'CARGO_VOLUME_EXCEEDED', params: { totalCm3: 9_600_000, cargoCm3: 6_000_000 } }] } },
      },
    })
    const user = renderWith(<ChangeVehicleDialog tripId="42" open onOpenChange={() => {}} />)
    const dialog = within(await screen.findByRole('dialog'))
    // Đúng thứ tự máy chủ trả
    expect((await dialog.findAllByRole('radio')).map((radio) => radio.closest('[data-vehicle-suggestion]')?.getAttribute('data-vehicle-suggestion')))
      .toStrictEqual(['22', '23', '21'])
    expect(dialog.getByText('Nhỏ nhất xếp thử đủ')).toBeInTheDocument()
    expect(dialog.getByRole('radio', { name: 'Suzuki Carry · 51D-100.01' })).toBeDisabled()
    expect(dialog.getByText('Hàng nặng 1.850 kg, vượt tải trọng 1.000 kg.')).toBeInTheDocument()
    expect(calls.some((call) => call.path.endsWith('/vehicle-choices'))).toBe(false)

    await user.click(dialog.getByRole('radio', { name: 'Isuzu QKR · 51D-200.02' }))
    await user.click(dialog.getByRole('button', { name: 'Đổi xe' }))
    expect(await dialog.findByText('Không dùng được xe này:')).toBeInTheDocument()
    expect(dialog.getByText('Hàng 9,6 m³ lớn hơn thể tích thùng 6,0 m³.')).toBeInTheDocument()
  })

  test('a schedule conflict warns on the row and stays selectable; a trip without a departure time is only a note', async () => {
    const { calls } = stubBackend({
      'GET /api/trips/42/vehicle-suggestions': {
        body: envelope(suggestionsBody([
          suggested(MEDIUM, { current: true }),
          suggested(vehicleConfig(24, 'Hino 500', '51D-400.04', [620, 235, 240], 8000), { scheduleUnknown: ['TRIP-80'] }),
          suggested(LIGHT, { result: 'RECOMMENDED', ...CLASH }),
        ])),
      },
      'PATCH /api/trips/42': { body: envelope(TRIP) },
    })
    const user = renderWith(<ChangeVehicleDialog tripId="42" open onOpenChange={() => {}} />)
    const dialog = within(await screen.findByRole('dialog'))
    const clashing = await dialog.findByRole('radio', { name: 'Isuzu QKR · 51D-200.02' })
    expect(clashing).toBeEnabled()
    expect(clashing).not.toBeChecked()
    expect(clashing).toHaveAccessibleDescription(CLASH_TEXT)
    expect(dialog.getByRole('radio', { name: 'Hino 500 · 51D-400.04' })).toHaveAccessibleDescription('Chưa rõ giờ xuất phát của chuyến TRIP-80 đang gắn xe này.')
    await user.click(clashing)
    await user.click(dialog.getByRole('button', { name: 'Đổi xe' }))
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toStrictEqual({ vehicleId: 22 }))
  })

  test('the fallback list (vehicle-choices) shows the same warning', async () => {
    stubBackend({
      'GET /api/trips/42/vehicle-suggestions': { body: envelope({ current: null, smaller: null, larger: null }) },
      'GET /api/trips/42/vehicle-choices': {
        body: envelope({
          cargo: { count: 1, totalKg: 10, totalCm3: 1000 },
          choices: [{ vehicle: LIGHT, status: 'AVAILABLE', current: false, busyTripCode: null, selectable: true, issues: [], ...CLASH }],
        }),
      },
    })
    renderWith(<ChangeVehicleDialog tripId="42" open onOpenChange={() => {}} />)
    const radio = await within(await screen.findByRole('dialog')).findByRole('radio', { name: 'Isuzu QKR · 51D-200.02' })
    expect(radio).toBeEnabled()
    expect(radio).toHaveAccessibleDescription(CLASH_TEXT)
  })

  test('an old server without the new suggestions falls back to vehicle-choices', async () => {
    const { calls } = stubBackend({
      'GET /api/trips/42/vehicle-suggestions': { body: envelope({ current: null, smaller: null, larger: null }) },
      'GET /api/trips/42/vehicle-choices': { body: envelope({ cargo: { count: 1, totalKg: 10, totalCm3: 1000 }, vehicles: [] }) },
    })
    renderWith(<ChangeVehicleDialog tripId="42" open onOpenChange={() => {}} />)
    await waitFor(() => expect(calls.some((call) => call.path === '/api/trips/42/vehicle-choices')).toBe(true))
  })
})
