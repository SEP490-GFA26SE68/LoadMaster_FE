import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeRoutes } from '@/test/fake-backend'
import { BackendOptimizationSetupRoute } from './BackendOptimizationSetupPage'
import { backendRunDialogChunk } from './run-dialog-chunk'

/**
 * Thẻ "Sức chở" của Thiết lập tối ưu (máy chủ): số của `GET …/capacity-check`, hàng vượt xe là cảnh báo kèm cách sửa
 * và vẫn chạy được (kể cả khi máy chủ còn gửi mức chặn cho kiện bắt buộc xếp); lời từ chối 400 `MUST_LOAD_EXCEEDS_VEHICLE` nói các số của `errors`; lần chạy "Không có lời giải" nói lý do có thể.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))
vi.mock('@/features/auth/AuthProvider', async original => ({ ...await original<typeof import('@/features/auth/AuthProvider')>(), useCurrentUser: () => ({ id: 'test-user', companyId: 'test-company' }) }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() } }))

const issue = (code: string, severity: string) => ({ code, severity, extra: 'ignored' })
const CHECK = {
  tripId: 42, vehicleId: 5, vehicleName: 'Tải 5,5 tấn', vehicleVolumeM3: 25.7, vehiclePayloadKg: 5500, floorAreaM2: '12.4', cargoCount: 872,
  cargoVolumeM3: 75.7, cargoWeightKg: 6432, mustLoadCount: 460, mustLoadVolumeM3: 32.2, mustLoadWeightKg: 3000, nonStackableCount: 816,
  nonStackableFootprintM2: 40.1, mustLoadNonStackableFootprintM2: 20.3,
  issues: [issue('MUST_LOAD_VOLUME_EXCEEDS', 'BLOCKING'), issue('CARGO_VOLUME_EXCEEDS', 'WARNING'), issue('FUTURE_CODE', 'BLOCKING')],
}
const WARNING_ONLY = { ...CHECK, issues: [issue('CARGO_VOLUME_EXCEEDS', 'WARNING'), issue('CARGO_WEIGHT_EXCEEDS', 'WARNING')] }
const BASE: FakeRoutes = {
  'GET /api/trips/42/detail': { body: envelope({ trip: { id: 42, tripCode: 'TRIP-0042', status: 'PLANNED' }, stops: [{ id: 91, stopSequence: 1 }] }) },
  'GET /api/trips/42/load-plans': { body: envelope({ tripId: 42, approvedPlanId: null, plans: [] }) },
  'POST /api/trips/42/optimize-loading': { body: envelope({ jobId: 'job-2', tripId: 42 }) },
  'GET /api/trips/optimization-jobs/job-2': { body: envelope({ jobId: 'job-2', status: 'RUNNING' }) },
}
const JOB = '41858661-1c23-372e-9329-e09660e2648b'

let calls: ReturnType<typeof stubBackend>['calls']
const setup = (routes: FakeRoutes) => { calls = stubBackend({ ...BASE, ...routes }).calls }
const posts = () => calls.filter((call) => call.method === 'POST')
const runButton = () => screen.getByRole('button', { name: /^Chạy tối ưu/ })

// Hộp chạy là gói tải riêng; lúc gói chưa về đã có ca riêng ở BackendSetupRun.backend.dom.test.tsx
beforeAll(async () => { await backendRunDialogChunk.load() })
beforeEach(() => { sessionStorage.clear(); connectApiAuth(() => Promise.resolve('token-1')) })
afterEach(() => vi.unstubAllGlobals())

function renderSetup() {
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

test('cargo over the vehicle: figures against the vehicle, how to fix, and the run still goes even when the server marks must-load as blocking', async () => {
  setup({ 'GET /api/trips/42/capacity-check': { body: envelope(CHECK) } })
  renderSetup()
  const card = (await screen.findByRole('heading', { name: 'Sức chở' })).closest('[data-capacity-card]') as HTMLElement
  expect(within(card).getByText('75,7 / 25,7 m³')).toBeInTheDocument()
  expect(within(card).getByText('6.432 kg / 5.500 kg')).toBeInTheDocument()
  expect(within(card).getByText('40,1 / 12,4 m²')).toBeInTheDocument()
  expect(screen.getByText('Hàng vượt sức chở của xe: vẫn chạy được, nhưng phương án sẽ thiếu kiện và chưa duyệt được.')).toBeInTheDocument()
  // Thước đo đã nói hai số và "Vượt": banner không nhắc lại các số đó
  expect(within(card).getAllByText('Vượt')).toHaveLength(3)
  expect(document.querySelectorAll('[data-capacity-issue]')).toHaveLength(0)
  expect(screen.getByText('Chia hàng ra nhiều chuyến, hoặc đổi sang xe lớn hơn.')).toBeInTheDocument()
  expect(card).not.toHaveTextContent(/bắt buộc/i)
  await userEvent.click(runButton())
  await waitFor(() => expect(posts().map((call) => call.path)).toEqual(['/api/trips/42/optimize-loading']))
})

test('a limit the card has no measure for is still told in words', async () => {
  // Máy chủ báo vượt nhưng không có số kiện, nên thẻ không vẽ được hai thước đo; sàn của xe bằng 0 thì thước đo cũng không vẽ được
  setup({ 'GET /api/trips/42/capacity-check': { body: envelope({
    ...CHECK, cargoCount: null, floorAreaM2: 0, issues: [issue('CARGO_WEIGHT_EXCEEDS', 'WARNING'), issue('NON_STACKABLE_FLOOR_EXCEEDS', 'WARNING')],
  }) } })
  renderSetup()
  await screen.findByText('Hàng vượt sức chở của xe: vẫn chạy được, nhưng phương án sẽ thiếu kiện và chưa duyệt được.')
  expect([...document.querySelectorAll<HTMLElement>('[data-capacity-issue]')].map((node) => node.dataset.capacityIssue))
    .toStrictEqual(['CARGO_WEIGHT_EXCEEDS', 'NON_STACKABLE_FLOOR_EXCEEDS'])
})

test('missing package data is told before the run button, does not block it, and the run dialog does not repeat it', async () => {
  const warnings = [{ code: 'PACKAGE_TYPE_MISSING', packageIds: [7, 8, 9] }]
  setup({
    'GET /api/trips/42/capacity-check': { body: envelope({ ...CHECK, issues: [], dataWarnings: warnings }) },
    'GET /api/trips/optimization-jobs/job-2': { body: envelope({ jobId: 'job-2', status: 'RUNNING', dataWarnings: warnings }) },
  })
  renderSetup()
  const warning = await screen.findByText(/^3 kiện chưa gắn loại kiện/)
  expect(warning.compareDocumentPosition(runButton()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(runButton()).toBeEnabled()
  await userEvent.click(runButton())
  await screen.findByRole('dialog')
  await waitFor(() => expect(calls.some((call) => call.path === '/api/trips/optimization-jobs/job-2')).toBe(true))
  expect(document.querySelectorAll('[data-data-warnings]')).toHaveLength(1)
})

test('an older server without the endpoint (404): no card, the run is not blocked', async () => {
  setup({})
  renderSetup()
  await waitFor(() => expect(calls.some((call) => call.path === '/api/trips/42/capacity-check')).toBe(true))
  expect(screen.queryByRole('heading', { name: 'Sức chở' })).not.toBeInTheDocument()
  expect(runButton()).toBeEnabled()
})

test('400 MUST_LOAD_EXCEEDS_VEHICLE: the figures from errors and how to fix, no job is read', async () => {
  setup({ 'POST /api/trips/42/optimize-loading': { status: 400, body: { success: false, code: 'MUST_LOAD_EXCEEDS_VEHICLE', message: 'raw server text', errors: CHECK } } })
  renderSetup()
  await userEvent.click(await screen.findByRole('button', { name: /^Chạy tối ưu/ }))
  const banner = (await screen.findByText('Chưa chạy: hàng vượt sức chở của Tải 5,5 tấn. Lần chạy không được tạo, không trừ credit.')).closest('[data-capacity-rejection]') as HTMLElement
  expect(within(banner).getByText('Tổng hàng chiếm 75,7 m³, lớn hơn thùng xe (25,7 m³).')).toBeInTheDocument()
  expect(within(banner).getByText('Chia hàng ra nhiều chuyến, hoặc đổi sang xe lớn hơn.')).toBeInTheDocument()
  expect(screen.queryByText('raw server text')).not.toBeInTheDocument()
  expect(calls.some((call) => call.path.startsWith('/api/trips/optimization-jobs/'))).toBe(false)
})

test('400 MUST_LOAD_EXCEEDS_VEHICLE with unreadable figures: the app sentence', async () => {
  setup({ 'POST /api/trips/42/optimize-loading': { status: 400, body: { success: false, code: 'MUST_LOAD_EXCEEDS_VEHICLE', message: 'raw', errors: { issues: [] } } } })
  renderSetup()
  await userEvent.click(await screen.findByRole('button', { name: /^Chạy tối ưu/ }))
  expect(await screen.findByText(/^Hàng vượt sức chở của xe: lần chạy không được tạo, không trừ credit\./)).toBeInTheDocument()
})

test.each([
  ['current issues as possible reasons', envelope(WARNING_ONLY), 'Tổng hàng chiếm 75,7 m³, lớn hơn thùng xe (25,7 m³).'],
  ['one general sentence when there is no issue', envelope({ ...CHECK, issues: [] }), 'Theo dữ liệu hiện tại của chuyến, hàng không vượt sức chở của xe. Kiểm lại kích thước kiện, hướng đặt và tải trên tối đa.'],
])('NO_SOLUTION run: %s', async (_name, capacity, sentence) => {
  setup({
    'GET /api/trips/42/capacity-check': { body: capacity },
    'POST /api/trips/42/optimize-loading': { body: envelope({ jobId: JOB, tripId: 42 }) },
    [`GET /api/trips/optimization-jobs/${JOB}`]: { body: envelope({ jobId: JOB, status: 'NO_SOLUTION' }) },
    [`GET /api/trips/optimization-jobs/${JOB}/plans`]: { body: envelope([]) },
  })
  renderSetup()
  await userEvent.click(await screen.findByRole('button', { name: /^Chạy tối ưu/ }))
  const dialog = await screen.findByRole('dialog')
  expect(await within(dialog).findByText(sentence)).toBeInTheDocument()
})
