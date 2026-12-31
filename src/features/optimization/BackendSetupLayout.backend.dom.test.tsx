import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeRoutes } from '@/test/fake-backend'
import { BackendOptimizationSetupRoute } from './BackendOptimizationSetupPage'

/**
 * Bố cục Thiết lập tối ưu của máy chủ: phần đánh số bên trái, thẻ tóm tắt bên phải có sức chở theo thước đo, số dư credit và nút chính ghi
 * giá của lần chạy; lịch sử gọn, thuật toán gom vào phần gập. Hết credit thì nút mờ, lý do ngay cạnh nút.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips', 'billing']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips' || feature === 'billing',
}))
vi.mock('@/features/auth/AuthProvider', async original => ({ ...await original<typeof import('@/features/auth/AuthProvider')>(), useCurrentUser: () => ({ id: 'test-user', companyId: 'test-company' }) }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() } }))

const plan = (id: number, job: string, label: string | null, extra: object = {}) => ({
  id, tripId: 42, jobUuid: job, objective: 'GON_NHAT', candidateLabel: label, algorithmName: 'SA_V2', runAlgorithm: 'EP_DBLF_GA', computationMs: null,
  createdAt: `2026-12-2${job.at(-1)}T08:15:00`, volumeUtilization: '0.5', weightUtilization: null, approved: false, approvedByName: null, placements: [], unplaced: [], ...extra,
})
const RUNS = [1, 2, 3, 4, 5].flatMap((run) => ['A', 'B', 'C'].map((label, index) => plan(run * 10 + index, `job-${run}`, label)))

const credit = (balance: number, status = 'ACTIVE'): FakeRoutes => ({
  'GET /api/subscription/current': { body: envelope({
    subscriptionId: 1, planId: 2, planName: 'Pro', tier: 'PRO', status, startedAt: '2026-01-01T08:00:00', expiresAt: '2099-10-01T08:00:00',
    autoRenew: true, creditsBalance: balance, creditsMonthlyGrant: 500, algorithmTier: 'EP_DBLF_GA',
  }) },
  'GET /api/credits/balance': { body: envelope({ companyId: 1, balance, isUnlimited: false }) },
  'GET /api/credits/pricing': { body: envelope({
    tier: 'PRO', pricePerCreditVnd: 326, tierPrices: { BASIC: 400, PRO: 326, ULTIMATE: 263 }, optimizationCost: 2, rerunCost: 1,
    minTopUpCredits: 1, maxTopUpCredits: null, unlimited: false, topUpAllowed: true, lowBalanceThreshold: 10,
  }) },
})

const BASE: FakeRoutes = {
  'GET /api/trips/42/detail': { body: envelope({
    trip: { id: 42, tripCode: 'TRIP-0042', status: 'PLANNED', packageCount: 40, vehicleName: 'Isuzu NQR 5,5 tấn', licensePlate: '51D-123.45' },
    stops: [
      { id: 92, stopSequence: 2, stopName: 'Kho Biên Hoà', address: 'Biên Hoà, Đồng Nai' },
      { id: 91, stopSequence: 1, stopName: 'Siêu thị Thủ Đức', address: 'Thủ Đức, TP.HCM' },
    ],
  }) },
  'GET /api/trips/42/load-plans': { body: envelope({ tripId: 42, approvedPlanId: null, plans: RUNS }) },
  'GET /api/trips/42/capacity-check': { body: envelope({
    tripId: 42, vehicleId: 5, vehicleName: 'Isuzu NQR 5,5 tấn', vehicleVolumeM3: 25, vehiclePayloadKg: 5500, floorAreaM2: 12.4, cargoCount: 40,
    cargoVolumeM3: 10, cargoWeightKg: 1100, nonStackableCount: 0, nonStackableFootprintM2: 0, issues: [],
  }) },
  ...credit(2412),
}

function open(routes: FakeRoutes = {}) {
  stubBackend({ ...BASE, ...routes })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter initialEntries={['/chuyen/42/toi-uu']}>
          <Routes><Route path="/chuyen/:tripId/toi-uu" element={<BackendOptimizationSetupRoute />} /></Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => { sessionStorage.clear(); connectApiAuth(() => Promise.resolve('token-1')) })
afterEach(() => { vi.unstubAllGlobals() })

test('nút chính ghi giá của lần chạy, số dư nằm ngay trên nút', async () => {
  open()
  const run = await screen.findByRole('button', { name: 'Chạy tối ưu · 2 credit' })
  expect(run).toBeEnabled()
  expect(run).not.toHaveAttribute('aria-describedby')
  expect(screen.getByText('Số dư 2.412 credit')).toBeInTheDocument()
})

test('hết credit: nút mờ, lý do nằm cạnh nút và là mô tả của nút', async () => {
  open(credit(1))
  const run = await screen.findByRole('button', { name: 'Chạy tối ưu · 2 credit' })
  expect(run).toBeDisabled()
  expect(run).toHaveAccessibleDescription('Không đủ credit cho lần chạy này — liên hệ quản trị công ty')
  expect(screen.getByText('Số dư 1 credit')).toBeInTheDocument()
})

test('số dư vừa đủ một lần chạy thì nút vẫn bấm được', async () => {
  open(credit(2))
  expect(await screen.findByRole('button', { name: 'Chạy tối ưu · 2 credit' })).toBeEnabled()
})

test('sức chở là thước đo kèm phần trăm, không chỉ chữ', async () => {
  open()
  const volume = await screen.findByRole('progressbar', { name: 'Thể tích' })
  expect(volume).toHaveAttribute('aria-valuenow', '40')
  expect(screen.getByRole('progressbar', { name: 'Khối lượng' })).toHaveAttribute('aria-valuenow', '20')
  expect(screen.getByText('10,0 / 25,0 m³')).toBeInTheDocument()
})

test('phần 1 nói hàng, xe và các điểm giao theo thứ tự; phần 2 nói sẽ nhận được những phương án nào', async () => {
  open()
  const cargo = (await screen.findByRole('heading', { name: 'Hàng và xe' })).closest('section')!
  expect(within(cargo).getByText('40 kiện')).toBeInTheDocument()
  expect(within(cargo).getByText('51D-123.45')).toBeInTheDocument()
  expect(within(cargo).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    expect.stringContaining('Siêu thị Thủ Đức'), expect.stringContaining('Kho Biên Hoà'),
  ])
  expect(within(screen.getByRole('list', { name: 'Tối đa ba phương án mỗi lần chạy' })).getAllByRole('listitem')).toHaveLength(3)
})

test('lịch sử gọn: mỗi lần chạy một dòng, thuật toán gom vào phần gập', async () => {
  open()
  const rows = await waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>('[data-run-history] > li')]
    expect(found).toHaveLength(3)
    return found
  })
  expect(within(rows[0]!).getByText('08:15 · 25/12/2026')).toBeInTheDocument()
  expect(within(rows[0]!).getByRole('link', { name: 'Mở phương án B trong Planner' })).toHaveAttribute('href', '/chuyen/TRIP-0042/phuong-an?revision=51')
  expect(within(rows[0]!).getByRole('link', { name: /So sánh/ })).toHaveAttribute('href', '/chuyen/TRIP-0042/so-sanh?lan-chay=job-5')
  for (const row of rows) expect(row).not.toHaveTextContent('SA')
  expect(screen.getByRole('button', { name: 'Xem thêm 2 lần' })).toBeInTheDocument()
  const algorithms = screen.getByText('Thuật toán đã chạy').closest('details')!
  expect(algorithms).not.toHaveAttribute('open')
  await userEvent.click(screen.getByText('Thuật toán đã chạy'))
  expect(within(algorithms).getAllByText(/SA — mô phỏng luyện kim, lõi xếp mới/)).toHaveLength(3)
})

/** Mở khối "Cách hệ thống tính" sau khi đã biết hạng của gói. */
async function openMethod(runName = 'Chạy tối ưu · 2 credit') {
  await screen.findByRole('button', { name: runName })
  const toggle = screen.getByRole('button', { name: 'Cách hệ thống tính' })
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(toggle)
  return within(document.getElementById(toggle.getAttribute('aria-controls') ?? '')!)
}

test('"Cách hệ thống tính" mở ra ba bước, chín luật và chín giả định trong một khối; số lấy từ hằng', async () => {
  open()
  const panel = await openMethod()
  expect(screen.queryByRole('button', { name: 'Giả định khi tính' })).not.toBeInTheDocument()
  expect(panel.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Ba bước của một lần chạy', 'Luật bắt buộc', 'Giả định'])
  const terms = panel.getAllByRole('term').map((term) => term.textContent)
  expect(terms).toEqual([
    '1. Dựng nhanh nhiều cách xếp', '2. Tìm cách tốt hơn', '3. Kiểm lại rồi chọn',
    'Nằm trong thùng', 'Không chồng lấn', 'Hướng đặt', 'Tải trọng xe', 'Đỡ đáy', 'Đứng vững', 'Tải đè lên kiện', 'Lọt cửa xe', 'Dỡ được theo thứ tự giao',
    'Hình dạng kiện', 'Số đo kiện', 'Hàng đè lên nhau', 'Thùng xe', 'Khi dỡ hàng', 'Khi xe chạy', 'Thứ tự giao', 'Một chuyến một xe', 'Trọng tâm và tải trục',
  ])
  expect(panel.getByText(/^Ít nhất 70% diện tích đáy/)).toBeInTheDocument()
  expect(panel.getByText(/chọn tối đa ba phương án khác nhau/)).toBeInTheDocument()
  expect(panel.queryByText(/Gói Cơ bản/)).not.toBeInTheDocument()
  expect(panel.getByText(/phanh \(0,8 g\) và vào cua \(0,5 g\).*ma sát giả định 0,3\./)).toBeInTheDocument()
})

test('"Cách hệ thống tính" của gói hết hạn nói theo hạng Cơ bản: không có bước tìm thêm, một phương án', async () => {
  open(credit(2412, 'EXPIRED'))
  const panel = await openMethod()
  expect(await panel.findByText(/^Gói Cơ bản không có bước này: kết quả lấy thẳng/)).toBeInTheDocument()
  expect(panel.getByText(/Gói Cơ bản trả một phương án\.$/)).toBeInTheDocument()
})

test('chưa đọc được gói thì "Cách hệ thống tính" nói câu đúng cho mọi hạng', async () => {
  open({ 'GET /api/subscription/current': { status: 500, body: { success: false, message: 'x' } } })
  const toggle = await screen.findByRole('button', { name: 'Cách hệ thống tính' })
  await userEvent.click(toggle)
  expect(screen.getByText(/^Gói có tìm kiếm thì hệ thống tiếp tục đổi/)).toBeInTheDocument()
  expect(screen.getByText(/tuỳ gói và tuỳ hàng\.$/)).toBeInTheDocument()
})

test('mỗi dòng lịch sử chỉ một nhãn: đã duyệt, hoặc số kiện chưa xếp của lần chạy đó', async () => {
  open({ 'GET /api/trips/42/load-plans': { body: envelope({ tripId: 42, approvedPlanId: 11, plans: [
    plan(11, 'job-1', 'A', { approved: true, approvedByName: 'Trần Minh Quân', unplaced: [{ packageId: 7 }] }),
    plan(21, 'job-2', 'A', { unplaced: [{ packageId: 7 }, { packageId: 8 }] }),
  ] }) } })
  const rows = await waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>('[data-run-history] > li')]
    expect(found).toHaveLength(2)
    return found
  })
  expect(rows[0]).toHaveTextContent('2 kiện chưa xếp')
  expect(rows[1]).toHaveTextContent('Đã duyệt')
  expect(rows[1]).not.toHaveTextContent('chưa xếp')
})
