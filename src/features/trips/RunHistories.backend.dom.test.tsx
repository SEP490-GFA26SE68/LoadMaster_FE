import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { BackendLoadPlansCard } from '@/features/optimization/BackendLoadPlansCard'
import { BackendRunHistoryCard } from '@/features/optimization/BackendRunHistoryCard'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, page, stubBackend } from '@/test/fake-backend'
import { BackendRoutePlansCard } from './BackendRoutePlansCard'

/**
 * Hai lịch sử của Chi tiết chuyến — lần chạy xếp hàng và lần tối ưu tuyến: chỉ ba lần mới nhất (cộng lần đang giữ bản đã duyệt), còn lại
 * mở bằng "Xem thêm n lần"; mỗi lần nói thời điểm, không nói mã băm.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))
beforeEach(() => connectApiAuth(() => Promise.resolve('token-1')))
afterEach(() => vi.unstubAllGlobals())

const show = (element: ReactNode) => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider><MemoryRouter>{element}</MemoryRouter></I18nProvider>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}
const jobId = (run: number) => `${run}a7f3c2e-1111`
const loadPlan = (run: number, approved = false) => ({
  id: 60 + run, tripId: 5, jobUuid: jobId(run), objective: 'GON_NHAT', candidateLabel: null, volumeUtilization: '0.5', approved, placements: [], unplaced: [],
})
const headings = () => screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)

function openLoadPlans() {
  stubBackend({
    'GET /api/trips/5/load-plans': { body: envelope({ tripId: 5, plans: [loadPlan(1, true), loadPlan(2), loadPlan(3), loadPlan(4), loadPlan(5), loadPlan(6)] }) },
    [`GET /api/trips/optimization-jobs/${jobId(6)}`]: { body: envelope({ jobId: jobId(6), status: 'COMPLETED', createdAt: '2026-11-06T08:15:00' }) },
    [`GET /api/trips/optimization-jobs/${jobId(5)}`]: { body: envelope({ jobId: jobId(5), status: 'COMPLETED', createdAt: '2026-11-05T14:30:00' }) },
  })
  return show(<BackendLoadPlansCard tripId="5" tripCode="TRIP-5" />)
}

test('lần chạy xếp hàng: ba lần mới nhất và lần có bản đã duyệt, kèm giờ chạy; lần không đọc được giờ thì đánh số', async () => {
  const user = openLoadPlans()
  expect(await screen.findByText('Lần chạy 08:15 · 06/11/2026')).toBeInTheDocument()
  expect(await screen.findByText('Lần chạy 14:30 · 05/11/2026')).toBeInTheDocument()
  expect(headings()).toHaveLength(4)
  expect(headings()[2]).toBe('Lần chạy 4')
  const approved = screen.getByRole('heading', { name: 'Lần chạy 1' }).closest('section')!
  expect(within(approved).getByText('Đã duyệt')).toBeInTheDocument()

  const more = screen.getByRole('button', { name: 'Xem thêm 2 lần' })
  expect(more).toHaveAttribute('aria-expanded', 'false')
  await user.click(more)
  expect(headings()).toHaveLength(6)
  await user.click(screen.getByRole('button', { name: 'Thu gọn' }))
  expect(headings()).toHaveLength(4)
})

test('lần chạy xếp hàng: không mã băm, không mã số nội bộ của phương án trên màn', async () => {
  openLoadPlans()
  await screen.findByText('Lần chạy 08:15 · 06/11/2026')
  expect(document.body.textContent).not.toMatch(/a7f3c2e|#\d/)
})

test('lần chạy xếp hàng ở Chi tiết chuyến: không lặp chỉ số của thẻ phương án, vẫn mở được Planner', async () => {
  stubBackend({ 'GET /api/trips/5/load-plans': { body: envelope({ tripId: 5, plans: [{ ...loadPlan(1), createdAt: '2026-11-06T08:15:00', weightUtilization: '0.4' }] }) } })
  show(<BackendLoadPlansCard tripId="5" tripCode="TRIP-5" />)
  expect(await screen.findByRole('link', { name: 'Mở trong Planner' })).toHaveAttribute('href', '/chuyen/TRIP-5/phuong-an?revision=61')
  expect(screen.queryByText('50%')).toBeNull()
  expect(screen.queryByText('Tải trọng')).toBeNull()
})

/** Lần 1 giữ bản đã duyệt nhưng chuyến đã đổi; lần 2 cũng lỗi thời; lần 3 chạy sau thay đổi, còn hiệu lực. */
const STALE_PLANS = [1, 2, 3].map((run) => ({
  ...loadPlan(run, run === 1), stale: run < 3, createdAt: `2026-11-0${run}T08:00:00`, unplaced: [{ packageId: 900 + run, packageCode: `PK-${run}`, reason: 'NO_SPACE' }],
}))
const stubStale = () => stubBackend({ 'GET /api/trips/5/load-plans': { body: envelope({ tripId: 5, plans: STALE_PLANS }) } })

test('Chi tiết chuyến: lần chạy lỗi thời có nhãn, vàng khi giữ bản đã duyệt; bản đó không còn mang nhãn "Đã duyệt"', async () => {
  stubStale()
  show(<BackendLoadPlansCard tripId="5" tripCode="TRIP-5" />)
  const section = async (day: number) => (await screen.findByRole('heading', { name: `Lần chạy 08:00 · 0${day}/11/2026` })).closest('section')!
  const approved = within(await section(1))
  expect(approved.getByText('Lỗi thời')).toHaveClass('bg-badge-warning-bg')
  expect(approved.getByText('Đã duyệt')).not.toHaveClass('bg-badge-cyan-bg')
  expect(approved.queryByText('1 kiện chưa xếp')).toBeNull()
  expect(within(await section(2)).getByText('Lỗi thời')).toHaveClass('bg-badge-neutral-bg')
  const current = within(await section(3))
  expect(current.queryByText('Lỗi thời')).toBeNull()
  expect(current.getByText('1 kiện chưa xếp')).toBeInTheDocument()
})

test('Thiết lập tối ưu: lịch sử báo lần chạy lỗi thời bằng một nhãn, lần còn hiệu lực báo số kiện chưa xếp', async () => {
  stubStale()
  show(<BackendRunHistoryCard tripId="5" tripCode="TRIP-5" />)
  const row = async (day: number) => within((await screen.findByText(`08:00 · 0${day}/11/2026`)).closest('li')!)
  const approved = await row(1)
  expect(approved.getByText('Lỗi thời')).toHaveClass('bg-badge-warning-bg')
  expect(approved.getByText('Đã duyệt')).not.toHaveClass('bg-badge-cyan-bg')
  expect((await row(2)).getByText('Lỗi thời')).toHaveClass('bg-badge-neutral-bg')
  const current = await row(3)
  expect(current.queryByText('Lỗi thời')).toBeNull()
  expect(current.getByText('1 kiện chưa xếp')).toBeInTheDocument()
})

const proposal = (run: number) => ({
  id: run, tripId: 5, planVersion: run, totalDistanceMeters: 1000, totalDurationSeconds: 120, isActive: false, runId: `${run}b8e4d1f-2222`,
  candidateLabel: 'A', objective: 'SHORTEST', approved: false, orderedStops: [1, 2], deadlineMissedCount: 0, createdAt: `2026-11-0${run}T08:00:00`,
})
const routeCard = <BackendRoutePlansCard tripId="5" tripCode="TRIP-5" canApprove stops={[]} hasLivePlan={false} />

test('lần tối ưu tuyến: ba lần mới nhất kèm giờ, còn lại sau "Xem thêm 1 lần"', async () => {
  stubBackend({ 'GET /api/trips/5/route-plans': { body: page([proposal(1), proposal(2), proposal(3), proposal(4)]) } })
  const user = show(routeCard)
  expect(await screen.findByText('Lần tối ưu 08:00 · 04/11/2026')).toBeInTheDocument()
  expect(headings()).toHaveLength(3)
  expect(document.body.textContent).not.toMatch(/b8e4d1f/)
  await user.click(screen.getByRole('button', { name: 'Xem thêm 1 lần' }))
  expect(headings()[3]).toBe('Lần tối ưu 08:00 · 01/11/2026')
})

test('chưa có đề xuất tuyến: không có thẻ nào, nút "Tối ưu tuyến" đã ở khối thứ tự ngay trên', async () => {
  const backend = stubBackend({ 'GET /api/trips/5/route-plans': { body: page([]) } })
  show(routeCard)
  await waitFor(() => expect(backend.calls).toHaveLength(1))
  await waitFor(() => expect(document.querySelector('[role="status"]')).toBeNull())
  expect(screen.queryByRole('heading', { name: 'Phương án tuyến' })).toBeNull()
  expect(screen.queryByText(/chưa có đề xuất tuyến/i)).toBeNull()
})
