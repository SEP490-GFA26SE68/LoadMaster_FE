import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { backendRunDialogChunk } from '@/features/optimization/run-dialog-chunk'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeRoutes } from '@/test/fake-backend'
import { installMatchMedia } from '@/test/match-media'
import type { Role } from '@/types/user'
import { PlanComparisonPage } from './PlanComparisonPage'

/**
 * "Chạy lại tối ưu" ở màn So sánh theo lần chạy bản máy chủ: nút phụ có giá chạy lại của bảng giá; bấm → hộp xác nhận → một lần gửi
 * `{ rerun: true }` kèm `Idempotency-Key` (lưu `sessionStorage` trước lời gọi) → hộp chạy → So sánh của lần chạy mới. Không có nút khi máy
 * chủ chưa có giá chạy lại, khi người xem không có `optimization.run`, khi phương án đã lỗi thời hay chuyến không còn Đã lập kế hoạch.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips', 'billing']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips' || feature === 'billing',
}))
const identity = vi.hoisted(() => ({ role: 'dispatcher' as string }))
vi.mock('@/features/auth/AuthProvider', async (original) => ({
  ...await original<typeof import('@/features/auth/AuthProvider')>(),
  useAuthSafe: () => ({ user: { id: 'US-1', companyId: 'C-1', role: identity.role, name: 'Điều phối', email: 'dp@example.com' } }),
}))

const KEY = '11111111-1111-4111-8111-111111111111'
const button = () => screen.queryByRole('button', { name: /^Chạy lại tối ưu/ })

const plan = (id: number, label: string, job: string, extra: object = {}) => ({
  id, tripId: 42, jobUuid: job, vehicleId: null, objective: null, candidateLabel: label, algorithmName: 'EP_DBLF', computationMs: 500,
  volumeUtilization: '0.6', weightUtilization: null, approved: false, approvedByName: null,
  placements: [{ id: id * 10, packageId: 100 + id, packageCode: `PK-${id}`, posX: '0', posY: '0', posZ: '0', packedLength: '100', packedWidth: '100', packedHeight: '100', stopSequence: 1, weightKg: '20' }],
  unplaced: [], ...extra,
})

const PRO = {
  subscriptionId: 1, planId: 2, planName: 'Pro', tier: 'PRO', status: 'ACTIVE', startedAt: '2026-10-01T08:00:00', expiresAt: '2099-11-01T08:00:00',
  autoRenew: true, creditsBalance: 30, creditsMonthlyGrant: 500, algorithmTier: 'EP_DBLF_GA',
}
const pricing = (extra: object = { rerunOptimizationCost: 1 }) => ({
  body: envelope({ tier: 'PRO', pricePerCreditVnd: 326, optimizationCost: 2, minTopUpCredits: 1, maxTopUpCredits: null, unlimited: false, topUpAllowed: true, lowBalanceThreshold: 10, ...extra }),
})

function routes(overrides: FakeRoutes = {}): FakeRoutes {
  return {
    'GET /api/trips': { body: { success: true, data: [{ id: 42, tripCode: 'TRIP-42' }], page: 0, size: 200, totalElements: 1, totalPages: 1, last: true } },
    'GET /api/trips/42/detail': { body: envelope({ trip: { id: 42, tripCode: 'TRIP-42', status: 'PLANNED', packageCount: 1 }, stops: [{ id: 91, stopSequence: 1 }] }) },
    'GET /api/subscription/current': { body: envelope(PRO) },
    'GET /api/credits/balance': { body: envelope({ companyId: 1, balance: 30, isUnlimited: false }) },
    'GET /api/credits/pricing': pricing(),
    'GET /api/trips/optimization-jobs/job-1': { body: envelope({ jobId: 'job-1', status: 'COMPLETED' }) },
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([plan(1, 'A', 'job-1'), plan(2, 'B', 'job-1'), plan(3, 'C', 'job-1')]) },
    'POST /api/trips/42/optimize-loading': { body: envelope({ job_id: 'job-2', dispatch_status: 'ACCEPTED' }) },
    'GET /api/trips/optimization-jobs/job-2': { body: envelope({ jobId: 'job-2', status: 'COMPLETED', rerun: true, packedPlanCount: 3 }) },
    'GET /api/trips/optimization-jobs/job-2/plans': { body: envelope([plan(4, 'A', 'job-2'), plan(5, 'B', 'job-2'), plan(6, 'C', 'job-2')]) },
    ...overrides,
  }
}

function Location() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname + location.search}</output>
}

function renderComparison(entry = '/chuyen/42/so-sanh?lan-chay=job-1') {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter initialEntries={[entry]}>
          <Routes><Route path="/chuyen/:tripId/so-sanh" element={<><PlanComparisonPage /><Location /></>} /></Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

const posts = (calls: readonly { method: string; path: string }[]) => calls.filter((call) => call.method === 'POST' && call.path === '/api/trips/42/optimize-loading')

// Hộp chạy là gói tải riêng; lúc gói chưa về đã có ca riêng ở BackendSetupRun.backend.dom.test.tsx
beforeAll(async () => { await backendRunDialogChunk.load() })
beforeEach(() => {
  sessionStorage.clear()
  identity.role = 'dispatcher'
  connectApiAuth(() => Promise.resolve('token-1'))
  vi.spyOn(crypto, 'randomUUID').mockReturnValue(KEY)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('xác nhận rồi gửi đúng một lần { rerun: true } kèm Idempotency-Key, hộp chạy, rồi mở So sánh của lần chạy mới', async () => {
  const headers: (string | null)[] = []
  let release!: () => void
  const held = new Promise<void>((resolve) => { release = resolve })
  const { calls } = stubBackend(routes())
  const stubbed = globalThis.fetch
  vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) => {
    if (init.method === 'POST') { headers.push(new Headers(init.headers).get('Idempotency-Key')); await held }
    return stubbed(input, init)
  })
  const user = userEvent.setup()
  renderComparison()

  expect(await screen.findByRole('button', { name: 'Chạy lại tối ưu · 1 credit' })).toBeEnabled()
  await user.click(button()!)
  const confirm = await screen.findByRole('dialog', { name: 'Chạy lại tối ưu?' })
  expect(within(confirm).getByText('Lần chạy lại dùng 1 credit · còn 30')).toBeInTheDocument()
  expect(within(confirm).getByText(/có thể giống hệt lần trước/)).toBeInTheDocument()
  const go = within(confirm).getByRole('button', { name: 'Chạy lại' })
  act(() => { go.click(); go.click() })

  // Khoá lưu trước lời gọi, lời gọi đang treo: chỉ một POST
  await waitFor(() => expect(headers).toHaveLength(1))
  const saved = Object.keys(sessionStorage).filter((key) => key.startsWith('loadmaster.initial-optimization.v1:')).map((key) => JSON.parse(sessionStorage.getItem(key)!))
  expect(saved).toEqual([{ key: KEY, request: { tripId: '42', rerun: true } }])
  await act(async () => release())

  await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/chuyen/TRIP-42/so-sanh?lan-chay=job-2'))
  expect(posts(calls)).toHaveLength(1)
  expect(posts(calls)[0]).toMatchObject({ body: { rerun: true } })
  expect(headers).toEqual([KEY])
  // Lần chạy mới mang dòng "Chạy lại với hạt giống mới"
  expect(await screen.findByText('Chạy lại với hạt giống mới')).toBeInTheDocument()
})

test('mở So sánh chưa tải gói hộp chạy; bấm "Chạy lại tối ưu" thì tải trong lúc đang hỏi xác nhận', async () => {
  vi.spyOn(backendRunDialogChunk, 'ready').mockReturnValue(null)
  const load = vi.spyOn(backendRunDialogChunk, 'load')
  stubBackend(routes())
  renderComparison()
  const rerun = await screen.findByRole('button', { name: 'Chạy lại tối ưu · 1 credit' })
  await new Promise((resolve) => { setTimeout(resolve, 800) })
  expect(load).not.toHaveBeenCalled()
  await userEvent.click(rerun)
  expect(await screen.findByRole('dialog', { name: 'Chạy lại tối ưu?' })).toBeInTheDocument()
  expect(load).toHaveBeenCalledTimes(1)
})

test('chạy lại xong: cảnh kết trong hộp chạy, rồi So sánh của lần chạy mới hiện ra và hộp đóng', async () => {
  const media = installMatchMedia({})
  const { calls } = stubBackend(routes())
  const user = userEvent.setup()
  renderComparison()
  await user.click(await screen.findByRole('button', { name: 'Chạy lại tối ưu · 1 credit' }))
  await user.click(within(await screen.findByRole('dialog', { name: 'Chạy lại tối ưu?' })).getByRole('button', { name: 'Chạy lại' }))

  expect(await screen.findByRole('link', { name: 'Xem các phương án' })).toHaveFocus()
  expect(screen.getByTestId('location')).toHaveTextContent('lan-chay=job-1')
  await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/chuyen/TRIP-42/so-sanh?lan-chay=job-2'), { timeout: 4000 })
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(await screen.findByText('Chạy lại với hạt giống mới')).toBeInTheDocument()
  expect(posts(calls)).toHaveLength(1)
  media.restore()
})

test('đóng hộp khi lần chạy lại còn chạy: còn dải và nút mở lại; xong thì ở lại màn, có lối sang So sánh của lần chạy mới', async () => {
  let done = false
  const state = () => (done ? { status: 'COMPLETED', packedPlanCount: 3 } : { status: 'RUNNING', elapsedMs: 9_000 })
  stubBackend(routes({ 'GET /api/trips/optimization-jobs/job-2': () => ({ body: envelope({ jobId: 'job-2', rerun: true, ...state() }) }) }))
  const user = userEvent.setup()
  renderComparison()
  await user.click(await screen.findByRole('button', { name: 'Chạy lại tối ưu · 1 credit' }))
  await user.click(within(await screen.findByRole('dialog', { name: 'Chạy lại tối ưu?' })).getByRole('button', { name: 'Chạy lại' }))
  await user.click(await screen.findByRole('button', { name: 'Đóng — vẫn chạy tiếp' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Mở lại hộp chạy' })).toHaveFocus())
  await user.keyboard('{Enter}')
  await user.click(await screen.findByRole('button', { name: 'Đóng — vẫn chạy tiếp' }))

  done = true
  const link = await screen.findByRole('link', { name: 'Xem các phương án' }, { timeout: 6000 })
  expect(link).toHaveAttribute('href', '/chuyen/TRIP-42/so-sanh?lan-chay=job-2')
  expect(screen.getByText('Lần chạy gần nhất đã xong.')).toBeInTheDocument()
  expect(screen.getByTestId('location')).toHaveTextContent('lan-chay=job-1')
})

test('chạy lại mà không có lời giải: hộp ở lại nói lý do và chuyện credit, màn vẫn là So sánh của lần đang xem', async () => {
  const media = installMatchMedia({})
  stubBackend(routes({
    'GET /api/trips/optimization-jobs/job-2': { body: envelope({ jobId: 'job-2', status: 'NO_SOLUTION', rerun: true, packedPlanCount: 0, creditStatus: 'REFUNDED' }) },
    // Máy chủ vẫn lưu một phương án rỗng cho lần chạy không có lời giải
    'GET /api/trips/optimization-jobs/job-2/plans': { body: envelope([plan(7, 'A', 'job-2', { candidateLabel: null, placements: [], unplaced: [{ packageId: 107, packageCode: 'PK-7', reason: 'NO_SPACE' }] })]) },
  }))
  const user = userEvent.setup()
  renderComparison()
  await user.click(await screen.findByRole('button', { name: 'Chạy lại tối ưu · 1 credit' }))
  await user.click(within(await screen.findByRole('dialog', { name: 'Chạy lại tối ưu?' })).getByRole('button', { name: 'Chạy lại' }))

  const dialog = await screen.findByRole('dialog', { name: 'Lần chạy không ra phương án' })
  await waitFor(() => expect(dialog.querySelector('[data-no-solution-reasons]')).not.toBeNull())
  expect(within(dialog).getByText('Lần chạy này không trừ credit.')).toBeInTheDocument()
  await new Promise((resolve) => setTimeout(resolve, 2500))
  expect(screen.getByTestId('location')).toHaveTextContent('/chuyen/42/so-sanh?lan-chay=job-1')
  expect(dialog).toBeInTheDocument()
  media.restore()
})

test('máy chủ chưa có giá chạy lại: không có nút', async () => {
  stubBackend(routes({ 'GET /api/credits/pricing': pricing({}) }))
  renderComparison()
  await screen.findAllByRole('link', { name: /trong Planner$/ })
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(button()).not.toBeInTheDocument()
  expect(screen.queryByText('Chạy lại với hạt giống mới')).not.toBeInTheDocument()
})

test.each<[string, Role | 'dispatcher', FakeRoutes]>([
  ['quản lý công ty không có optimization.run', 'companyManager', {}],
  ['phương án đã lỗi thời', 'dispatcher', { 'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([plan(1, 'A', 'job-1', { stale: true })]) } }],
  ['chuyến không còn Đã lập kế hoạch', 'dispatcher', { 'GET /api/trips/42/detail': { body: envelope({ trip: { id: 42, tripCode: 'TRIP-42', status: 'LOADING' }, stops: [] }) } }],
])('không có nút: %s', async (_name, role, overrides) => {
  identity.role = role
  const { calls } = stubBackend(routes(overrides))
  renderComparison()
  await screen.findAllByRole('link', { name: /trong Planner$/ })
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(button()).not.toBeInTheDocument()
  if (role === 'companyManager') expect(calls.some((call) => call.path === '/api/credits/pricing')).toBe(false)
})

const staleRun = { 'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([plan(1, 'A', 'job-1', { stale: true })]) } }

test('phương án lỗi thời: câu báo kèm lối tới Thiết lập tối ưu, chỉ khi chạy lại được ở đó', async () => {
  stubBackend(routes(staleRun))
  renderComparison()
  expect(await screen.findByRole('link', { name: 'Tới Thiết lập tối ưu' })).toHaveAttribute('href', '/chuyen/42/toi-uu')
})

test('phương án lỗi thời, người xem không chạy được tối ưu: không có lối đó', async () => {
  identity.role = 'companyManager'
  stubBackend(routes(staleRun))
  renderComparison()
  await screen.findByText('Phương án đã lỗi thời: tối ưu lại rồi mới duyệt được.')
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(screen.queryByRole('link', { name: 'Tới Thiết lập tối ưu' })).not.toBeInTheDocument()
})

test('hết credit cho lần chạy lại: nút mờ kèm lý do', async () => {
  stubBackend(routes({ 'GET /api/credits/balance': { body: envelope({ companyId: 1, balance: 0, isUnlimited: false }) } }))
  renderComparison()
  const rerun = await screen.findByRole('button', { name: 'Chạy lại tối ưu · 1 credit' })
  expect(rerun).toBeDisabled()
  expect(rerun).toHaveAccessibleDescription('Không đủ credit cho lần chạy này — liên hệ quản trị công ty')
})

test('409 OPTIMIZATION_RERUN_NOT_AVAILABLE: câu của app, không giữ khoá, không gửi lại', async () => {
  const { calls } = stubBackend(routes({
    'POST /api/trips/42/optimize-loading': { status: 409, body: { success: false, code: 'OPTIMIZATION_RERUN_NOT_AVAILABLE', message: 'raw server text' } },
  }))
  const user = userEvent.setup()
  renderComparison()
  await user.click(await screen.findByRole('button', { name: 'Chạy lại tối ưu · 1 credit' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Chạy lại' }))
  expect(await screen.findByText(/^Chưa chạy lại được: chuyến cần một lần chạy tối ưu thành công/)).toBeInTheDocument()
  expect(screen.queryByText('raw server text')).not.toBeInTheDocument()
  expect(Object.keys(sessionStorage).filter((key) => key.startsWith('loadmaster.initial-optimization.v1:'))).toEqual([])
  expect(posts(calls)).toHaveLength(1)
  expect(screen.getByTestId('location')).toHaveTextContent('/chuyen/42/so-sanh?lan-chay=job-1')
  // Bấm lại là một hành động mới, nút không kẹt
  expect(button()).toBeEnabled()
})

test('402 hết credit: câu PAYMENT_REQUIRED sẵn có', async () => {
  stubBackend(routes({ 'POST /api/trips/42/optimize-loading': { status: 402, body: { success: false, message: 'Insufficient credits' } } }))
  const user = userEvent.setup()
  renderComparison()
  await user.click(await screen.findByRole('button', { name: 'Chạy lại tối ưu · 1 credit' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Chạy lại' }))
  expect(await screen.findByText('Không đủ credit hoặc gói cước không còn hiệu lực cho thao tác này.')).toBeInTheDocument()
})
