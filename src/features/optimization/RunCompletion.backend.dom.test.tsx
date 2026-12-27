import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeReply } from '@/test/fake-backend'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { BackendOptimizationSetupRoute } from './BackendOptimizationSetupPage'
import { backendRunDialogChunk } from './run-dialog-chunk'
import { comparisonPageChunk } from './comparison-page-chunk'
import { saveOptimizationAction } from './initial-optimization-action'

/**
 * Cảnh kết của hộp chạy ở Thiết lập tối ưu: lần chạy xong thì hộp dựng các phương án vừa lưu, nút "Xem các phương án" nhận con trỏ ngay, và
 * màn So sánh mở đúng một lần. Người xem chọn giảm chuyển động thì mở thẳng So sánh.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))
vi.mock('./comparison-page-chunk', () => ({ comparisonPageChunk: { preload: vi.fn() } }))
vi.mock('@/features/auth/AuthProvider', async original => ({ ...await original<typeof import('@/features/auth/AuthProvider')>(), useCurrentUser: () => ({ id: 'test-user', companyId: 'test-company' }) }))

const RUNNING: FakeReply = { body: envelope({ jobId: 'job-9', status: 'RUNNING', elapsedMs: 19_000, timeLimitSec: 90, progress: { stage: 'SELECTING', totalPackages: 3, bestPlacedCount: 3, bestVolumePercent: '40' } }) }
const COMPLETED: FakeReply = { body: envelope({ jobId: 'job-9', status: 'COMPLETED', planCount: 3 }) }
const PLANS = (['GON_NHAT', 'GOM_DIEM_GIAO', 'VUNG_NHAT'] as const).map((planType, index) => ({
  id: 21 + index, tripId: 42, vehicleId: 3, jobUuid: 'job-9', objective: planType, planType, candidateLabel: 'ABC'[index], algorithmName: 'GA', computationMs: 26_500,
  volumeUtilization: '0.4', weightUtilization: null, approved: false, approvedByName: null, unplaced: [],
  placements: [0, 1, 2].map((item) => ({
    id: 100 * (index + 1) + item, packageId: item + 1, packageCode: `PK-${item + 1}`, posX: String(item * 100), posY: '0', posZ: '0',
    packedLength: '100', packedWidth: '100', packedHeight: '100', stepSequence: item + 1, stopSequence: 1, weightKg: '20',
  })),
}))

const DETAIL: FakeReply = { body: envelope({ trip: { id: 42, tripCode: 'TRIP-0042', status: 'PLANNED', vehicleId: 3 }, stops: [{ id: 91, stopSequence: 1 }] }) }

/** Lần chạy không có lời giải: máy chủ vẫn lưu đúng một phương án rỗng — không kiện nào lên xe, mọi kiện ở danh sách chưa xếp. */
const EMPTY_PLAN = {
  ...PLANS[0], id: 31, planType: null, candidateLabel: null, volumeUtilization: '0', placements: [],
  unplaced: [{ packageId: 1, packageCode: 'PK-1', reason: 'CONSTRAINT_VIOLATED', violatedConstraints: ['AXLE_CONFIG_MISSING'] }],
}

let jobReply: FakeReply
let plansReply: FakeReply
let detailReply: FakeReply
let media: MatchMediaControl | null
const visited: string[] = []

// Hộp chạy là gói tải riêng; lúc gói chưa về đã có ca riêng ở BackendSetupRun.backend.dom.test.tsx
beforeAll(async () => { await backendRunDialogChunk.load() })
beforeEach(() => {
  sessionStorage.clear()
  visited.length = 0
  media = null
  jobReply = RUNNING
  plansReply = { body: envelope(PLANS) }
  detailReply = DETAIL
  connectApiAuth(() => Promise.resolve('token-1'))
  stubBackend({
    'GET /api/trips/42/detail': () => detailReply,
    'GET /api/trips/42/load-plans': { body: envelope({ tripId: 42, approvedPlanId: null, plans: [] }) },
    'GET /api/trips/optimization-jobs/job-9': () => jobReply,
    'GET /api/trips/optimization-jobs/job-9/plans': () => plansReply,
    'GET /api/vehicles/3/config': { body: envelope({ vehicleId: 3, vehicleName: 'Isuzu NQR75', licensePlate: '51D-123.45', innerLength: 620, innerWidth: 220, innerHeight: 215, maxPayloadKg: '5500', obstacles: [] }) },
  })
  saveOptimizationAction({ userId: 'test-user', companyId: 'test-company', tripId: '42' }, {
    key: crypto.randomUUID(), request: { tripId: '42' }, jobId: 'job-9', dispatchStatus: 'ACCEPTED',
  })
})

afterEach(() => {
  media?.restore()
  vi.unstubAllGlobals()
})

function Visits() {
  const { pathname, search, key } = useLocation()
  useEffect(() => { visited.push(pathname + search) }, [pathname, search, key])
  return null
}

function openSetup() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter initialEntries={['/chuyen/42/toi-uu']}>
          <Visits />
          <Routes>
            <Route path="/chuyen/:tripId/toi-uu" element={<BackendOptimizationSetupRoute />} />
            <Route path="/chuyen/:tripId/so-sanh" element={<p>Màn So sánh</p>} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

const COMPARE = '/chuyen/TRIP-0042/so-sanh?lan-chay=job-9'

test('xong: hộp dựng ba phương án, nút xem nhận con trỏ, rồi màn So sánh tự mở đúng một lần', async () => {
  media = installMatchMedia({})
  openSetup()
  const dialog = await screen.findByRole('dialog')
  jobReply = COMPLETED
  const view = await within(dialog).findByRole('link', { name: 'Xem các phương án' }, { timeout: 4000 })
  expect(view).toHaveFocus()
  expect(view).toHaveAttribute('href', COMPARE)
  expect(within(dialog).getByRole('status')).toHaveTextContent('Đã xong: 3 phương án. Đang mở màn So sánh.')
  const cards = within(await within(dialog).findByRole('list')).getAllByRole('listitem')
  expect(cards.map((card) => within(card).getByText(/^(Gọn nhất|Gom theo điểm giao|Vững nhất)$/).textContent)).toEqual(['Gọn nhất', 'Gom theo điểm giao', 'Vững nhất'])
  expect(within(cards[0]!).getByText('3 / 3 kiện')).toBeInTheDocument()
  expect(within(cards[0]!).getByText('Lấp đầy 40,0%')).toBeInTheDocument()
  expect(within(cards[0]!).getByRole('img', { name: /3/ })).toBeInTheDocument()
  // Mở lại màn lúc lần chạy còn dở: hộp mở ngay nên gói của màn So sánh chưa về, cảnh kết tải nốt
  await waitFor(() => expect(comparisonPageChunk.preload).toHaveBeenCalled())
  expect(await screen.findByText('Màn So sánh', undefined, { timeout: 4000 })).toBeInTheDocument()
  await new Promise((resolve) => setTimeout(resolve, 2000))
  expect(visited).toEqual(['/chuyen/42/toi-uu', COMPARE])
})

test('vào cảnh kết: lượt vẽ đầu chỉ gỡ thân hộp cũ, ba thẻ dựng ở lượt vẽ nền kế tiếp', async () => {
  media = installMatchMedia({})
  openSetup()
  const dialog = await screen.findByRole('dialog')
  await waitFor(() => expect(dialog.querySelector('[data-run-figure]')).not.toBeNull())
  const commits: { figure: boolean; cards: number }[] = []
  const observer = new MutationObserver(() => {
    commits.push({ figure: dialog.querySelector('[data-run-figure]') !== null, cards: dialog.querySelectorAll('[data-run-finale] > li').length })
  })
  observer.observe(dialog, { childList: true, subtree: true })
  jobReply = COMPLETED
  await waitFor(() => expect(dialog.querySelectorAll('[data-run-finale] > li')).toHaveLength(3), { timeout: 4000 })
  observer.disconnect()
  expect(commits).toContainEqual({ figure: false, cards: 0 })
})

test('bấm "Xem các phương án" giữa cảnh kết: sang So sánh ngay và không mở lần thứ hai', async () => {
  media = installMatchMedia({})
  openSetup()
  const dialog = await screen.findByRole('dialog')
  jobReply = COMPLETED
  await userEvent.click(await within(dialog).findByRole('link', { name: 'Xem các phương án' }, { timeout: 4000 }))
  expect(await screen.findByText('Màn So sánh')).toBeInTheDocument()
  await new Promise((resolve) => setTimeout(resolve, 2000))
  expect(visited).toEqual(['/chuyen/42/toi-uu', COMPARE])
})

test('đóng hộp giữa cảnh kết: ở lại Thiết lập, có dòng "Lần chạy gần nhất đã xong"', async () => {
  media = installMatchMedia({})
  openSetup()
  const dialog = await screen.findByRole('dialog')
  jobReply = COMPLETED
  await within(dialog).findByRole('link', { name: 'Xem các phương án' }, { timeout: 4000 })
  await userEvent.click(within(dialog).getAllByRole('button', { name: 'Đóng' }).at(-1)!)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByText('Lần chạy gần nhất đã xong.')).toBeInTheDocument()
  await new Promise((resolve) => setTimeout(resolve, 2000))
  expect(visited).toEqual(['/chuyen/42/toi-uu'])
})

test('đọc lại chuyến lỗi đúng lúc vừa chạy xong: cảnh kết còn nguyên và So sánh vẫn mở', async () => {
  media = installMatchMedia({})
  openSetup()
  const dialog = await screen.findByRole('dialog')
  detailReply = { status: 503, body: { success: false, message: 'Service Unavailable' } }
  jobReply = COMPLETED
  expect(await within(dialog).findByRole('link', { name: 'Xem các phương án' }, { timeout: 4000 })).toBeInTheDocument()
  await new Promise((resolve) => setTimeout(resolve, 400))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(await screen.findByText('Màn So sánh', undefined, { timeout: 4000 })).toBeInTheDocument()
})

test.each<[string, string | undefined, string | null]>([
  ['máy chủ đã hoàn credit', 'REFUNDED', 'Lần chạy này không trừ credit.'],
  ['máy chủ đang hoàn credit', 'REFUND_PENDING', 'Đang xử lý hoàn Credit.'],
  ['máy chủ không nói gì về credit', undefined, null],
])('không có lời giải, %s: hộp ở lại nói lý do, không cảnh kết, không tự sang So sánh', async (_name, creditStatus, creditLine) => {
  media = installMatchMedia({})
  openSetup()
  const dialog = await screen.findByRole('dialog')
  plansReply = { body: envelope([EMPTY_PLAN]) }
  jobReply = { body: envelope({
    jobId: 'job-9', status: 'NO_SOLUTION', planCount: 1, packedPlanCount: 0, creditStatus,
    progress: { stage: 'SAVING', totalPackages: 3, bestPlacedCount: 2, bestVolumePercent: '30' },
  }) }
  expect(await within(dialog).findByRole('alert', undefined, { timeout: 4000 })).toHaveTextContent('Không có phương án hợp lệ')
  expect(await within(dialog).findByText(/^Loại xe chưa đủ thông số trục/)).toBeInTheDocument()
  await waitFor(() => expect(dialog.querySelector('[data-no-solution-reasons]')).not.toBeNull())
  await new Promise((resolve) => setTimeout(resolve, 2500))
  expect(visited).toEqual(['/chuyen/42/toi-uu'])
  expect(screen.getByRole('dialog')).toBe(dialog)
  expect(within(dialog).queryByRole('link')).not.toBeInTheDocument()
  expect(dialog.querySelector('[data-run-figure]')).toBeNull()
  if (creditLine !== null) expect(within(dialog).getByText(creditLine)).toBeInTheDocument()
  else expect(within(dialog).queryByText(/credit/i)).not.toBeInTheDocument()
})

test('không có lời giải, đóng hộp: màn giữ lý do, không in tên phương án rỗng máy chủ lưu', async () => {
  media = installMatchMedia({})
  openSetup()
  const dialog = await screen.findByRole('dialog')
  plansReply = { body: envelope([{ ...EMPTY_PLAN, planName: 'Plan_d45ddc29' }]) }
  jobReply = { body: envelope({ jobId: 'job-9', status: 'NO_SOLUTION', planCount: 1, packedPlanCount: 0 }) }
  await within(dialog).findByText(/^Loại xe chưa đủ thông số trục/, undefined, { timeout: 4000 })
  await userEvent.click(within(dialog).getAllByRole('button', { name: 'Đóng' }).at(-1)!)
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByText('Không có phương án hợp lệ')).toBeInTheDocument()
  expect(screen.getByText(/^Loại xe chưa đủ thông số trục/)).toBeInTheDocument()
  expect(screen.queryByText('Plan_d45ddc29')).not.toBeInTheDocument()
})

test('giảm chuyển động: không có cảnh kết, mở thẳng So sánh', async () => {
  media = installMatchMedia({ '(prefers-reduced-motion: reduce)': true })
  openSetup()
  await screen.findByRole('dialog')
  jobReply = COMPLETED
  expect(await screen.findByText('Màn So sánh', undefined, { timeout: 4000 })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await waitFor(() => expect(visited).toEqual(['/chuyen/42/toi-uu', COMPARE]))
})
