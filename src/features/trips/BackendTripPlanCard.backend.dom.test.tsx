import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'
import { SERVER_PLAN_METRICS } from '@/test/server-plan-metrics'
import { BackendTripPlanCard } from './BackendTripPlanCard'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

/**
 * Thẻ hình phương án ở đầu Chi tiết chuyến bản máy chủ: phương án của lần tối ưu đang dùng, đổi A · B · C ngay tại thẻ, bốn số và lối mở
 * 3D. Chuyến chưa có phương án thì không có thẻ.
 */
const box = (id: number, x: string, stop: number | null) => ({
  id, packageId: 100 + id, packageCode: `PK-${id}`, posX: x, posY: '0', posZ: '0', packedLength: '100', packedWidth: '100', packedHeight: '100',
  stopSequence: stop, weightKg: '20',
})
const plan = (id: number, label: string, planType: string, extra: object = {}) => ({
  id, tripId: 42, jobUuid: 'job-1', vehicleId: 7, objective: null, candidateLabel: label, planType, complete: true, algorithmName: 'EP_DBLF',
  computationMs: null, volumeUtilization: '0.6', weightUtilization: '0.4', approved: false, approvedByName: null, stale: false,
  planMetrics: SERVER_PLAN_METRICS, placements: [box(1, '0', 1), box(2, '100', 2)], unplaced: [], ...extra,
})
const VEHICLE = {
  vehicleId: 7, vehicleName: 'Xe tải 1,5 tấn', licensePlate: '51C-123.45', innerLength: 400, innerWidth: 200, innerHeight: 200, maxPayloadKg: '1500',
}

beforeEach(() => connectApiAuth(() => Promise.resolve('token-1')))
afterEach(() => vi.unstubAllGlobals())

function renderCard(plans: object[], vehicle: { status?: number; body: unknown } = { body: envelope(VEHICLE) }) {
  const { calls } = stubBackend({
    'GET /api/trips/42/load-plans': { body: envelope({ tripId: 42, plans }) },
    'GET /api/vehicles/7/config': vehicle,
  })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider><MemoryRouter><BackendTripPlanCard tripId="42" tripCode="TRIP-42" /></MemoryRouter></I18nProvider>
    </QueryClientProvider>,
  )
  return calls
}

const RUN = [plan(1, 'A', 'GON_NHAT'), plan(2, 'B', 'GOM_DIEM_GIAO', { volumeUtilization: '0.55' }), plan(3, 'C', 'VUNG_NHAT')]

test('mở ở phương án A, đổi sang B thì số và lối mở 3D theo B', async () => {
  const user = userEvent.setup()
  renderCard(RUN)
  const choices = await screen.findByRole('group', { name: 'Chọn phương án' })
  expect(within(choices).getAllByRole('button').map((button) => button.textContent)).toEqual(['A Gọn nhất', 'B Gom theo điểm giao', 'C Vững nhất'])
  expect(within(choices).getByRole('button', { name: /A Gọn nhất/ })).toHaveAttribute('aria-pressed', 'true')
  const card = screen.getByRole('region', { name: 'Phương án xếp hàng' })
  expect(card).toHaveTextContent('2 / 2 kiện')
  expect(card).toHaveTextContent('60,0%')
  expect(card).toHaveTextContent('Chiều dài dùng')

  await user.click(within(choices).getByRole('button', { name: /B Gom/ }))
  expect(card).toHaveTextContent('55,0%')
  expect(card).toHaveTextContent('Chồng lấn điểm giao')
  expect(card).not.toHaveTextContent('Chiều dài dùng')
  expect(within(card).getByRole('link', { name: /3D/ })).toHaveAttribute('href', '/chuyen/TRIP-42/phuong-an?revision=2')
  await waitFor(() => expect(card.querySelector('svg[role="img"], [role="img"]')).not.toBeNull())
})

test('có phương án đã duyệt còn hiệu lực thì mở ở đó, dù lần chạy sau mới hơn', async () => {
  renderCard([
    RUN[0]!, plan(2, 'B', 'GOM_DIEM_GIAO', { approved: true, approvedByName: 'Hà' }), RUN[2]!,
    ...RUN.map((item, index) => ({ ...item, id: 11 + index, jobUuid: 'job-2' })),
  ])
  const choices = await screen.findByRole('group', { name: 'Chọn phương án' })
  expect(within(choices).getByRole('button', { name: /B Gom/ })).toHaveAttribute('aria-pressed', 'true')
  const card = screen.getByRole('region', { name: 'Phương án xếp hàng' })
  expect(card).toHaveTextContent('Đã duyệt')
  expect(within(card).getByRole('link', { name: /3D/ })).toHaveAttribute('href', '/chuyen/TRIP-42/phuong-an?revision=2')
})

test('bản duyệt mang cùng tên với bản gốc thì chỉ một nút cho tên đó, mở bản đã duyệt', async () => {
  renderCard([...RUN, plan(4, 'A', 'GON_NHAT', { approved: true })])
  const choices = await screen.findByRole('group', { name: 'Chọn phương án' })
  expect(within(choices).getAllByRole('button')).toHaveLength(3)
  expect(screen.getByRole('link', { name: /3D/ })).toHaveAttribute('href', '/chuyen/TRIP-42/phuong-an?revision=4')
})

test('thiếu kiện thì nói còn bao nhiêu kiện chưa xếp', async () => {
  renderCard([plan(1, 'A', 'GON_NHAT', { complete: false, unplaced: [{ packageId: 9, packageCode: 'PK-9', reasonCode: 'NO_SPACE' }] })])
  expect(await screen.findByText('1 kiện chưa xếp')).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: 'Chọn phương án' })).toBeNull()
})

test('không đọc được xe thì bỏ hình, không để khung rỗng; đổi phương án và mở 3D vẫn dùng được', async () => {
  const calls = renderCard(RUN, { status: 500, body: { success: false, message: 'x' } })
  const card = await screen.findByRole('region', { name: 'Phương án xếp hàng' })
  await waitFor(() => expect(calls.some((call) => String(call.path).includes('/api/vehicles/7/config'))).toBe(true))
  await waitFor(() => expect(card.firstElementChild!.querySelector('div:empty')).toBeNull())
  expect(within(card).getByRole('group', { name: 'Chọn phương án' })).toBeInTheDocument()
  expect(within(card).getByRole('link', { name: /3D/ })).toBeInTheDocument()
})

test('chỗ xếp không nằm gọn trong lòng thùng của xe đọc được thì cũng không có khung rỗng', async () => {
  renderCard(RUN, { body: envelope({ ...VEHICLE, innerLength: 150 }) })
  const card = await screen.findByRole('region', { name: 'Phương án xếp hàng' })
  await waitFor(() => expect(card.firstElementChild!.querySelector('div:empty')).toBeNull())
  expect(within(card).queryByRole('img')).toBeNull()
})

test('chuyến đã huỷ: kiện không còn điểm giao vẫn có hình cách xếp, kèm một câu nói màu xám là gì, không có nút mở 3D', async () => {
  renderCard(RUN.map((item) => ({ ...item, placements: [box(1, '0', null), box(2, '100', null)] })))
  const card = await screen.findByRole('region', { name: 'Phương án xếp hàng' })
  expect(await within(card).findByRole('img')).toBeInTheDocument()
  expect(within(card).getByText('Màu xám: kiện không còn thuộc điểm giao nào của chuyến.')).toBeInTheDocument()
  expect(within(card).queryByRole('link', { name: /3D/ })).toBeNull()
  expect(card).not.toHaveTextContent(/null|undefined/)
})

test('mọi kiện còn điểm giao thì không có câu về màu xám', async () => {
  renderCard(RUN)
  const card = await screen.findByRole('region', { name: 'Phương án xếp hàng' })
  expect(await within(card).findByRole('img')).toBeInTheDocument()
  expect(within(card).queryByText(/Màu xám/)).toBeNull()
})

test('chưa có phương án nào thì không có thẻ', async () => {
  const calls = renderCard([])
  await waitFor(() => expect(calls).toHaveLength(1))
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(screen.queryByRole('region')).toBeNull()
})
