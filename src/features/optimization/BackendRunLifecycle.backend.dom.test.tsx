import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeReply } from '@/test/fake-backend'
import { BackendOptimizationSetupRoute } from './BackendOptimizationSetupPage'
import { backendRunDialogChunk } from './run-dialog-chunk'
import { saveOptimizationAction } from './initial-optimization-action'

/**
 * Vòng đời của hộp chạy ở Thiết lập tối ưu: mở lại màn khi lần chạy trước còn chạy hoặc đã xong, đóng hộp mà lần chạy vẫn tiếp tục, và mất
 * kết nối giữa chừng. Lần chạy đã xong từ trước không được tự đưa người dùng đi đâu.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))
vi.mock('@/features/auth/AuthProvider', async original => ({ ...await original<typeof import('@/features/auth/AuthProvider')>(), useCurrentUser: () => ({ id: 'test-user', companyId: 'test-company' }) }))

const running = (placed: number): FakeReply => ({
  body: envelope({
    jobId: 'job-9', status: 'RUNNING', elapsedMs: 19_000, timeLimitSec: 90,
    progress: { stage: 'IMPROVING', algorithm: 'GA', layoutsTried: 40, totalPackages: 150, bestPlacedCount: placed, bestVolumePercent: '70' },
  }),
})
const COMPLETED: FakeReply = { body: envelope({ jobId: 'job-9', status: 'COMPLETED', planCount: 1 }) }
const PLAN = {
  id: 12, tripId: 42, jobUuid: 'job-9', objective: 'GON_NHAT', candidateLabel: 'A', algorithmName: 'EP_DBLF', computationMs: 800,
  volumeUtilization: '0.5', weightUtilization: null, approved: false, approvedByName: null, placements: [], unplaced: [],
}

let jobReply: () => FakeReply

// Hộp chạy là gói tải riêng; lúc gói chưa về đã có ca riêng ở BackendSetupRun.backend.dom.test.tsx
beforeAll(async () => { await backendRunDialogChunk.load() })
beforeEach(() => {
  sessionStorage.clear()
  connectApiAuth(() => Promise.resolve('token-1'))
  jobReply = () => running(140)
  stubBackend({
    'GET /api/trips/42/detail': { body: envelope({ trip: { id: 42, tripCode: 'TRIP-0042', status: 'PLANNED' }, stops: [{ id: 91, stopSequence: 1 }] }) },
    'GET /api/trips/42/load-plans': { body: envelope({ tripId: 42, approvedPlanId: null, plans: [] }) },
    'GET /api/trips/optimization-jobs/job-9': () => jobReply(),
    'GET /api/trips/optimization-jobs/job-9/plans': { body: envelope([PLAN]) },
  })
  // Lần chạy của lần mở màn trước, còn trong sessionStorage của tab
  saveOptimizationAction({ userId: 'test-user', companyId: 'test-company', tripId: '42' }, {
    key: crypto.randomUUID(), request: { tripId: '42' }, jobId: 'job-9', dispatchStatus: 'ACCEPTED',
  })
})

afterEach(() => {
  onlineManager.setOnline(true)
  vi.unstubAllGlobals()
})

function reopenSetup() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter initialEntries={['/chuyen/42/toi-uu']}>
          <Routes>
            <Route path="/chuyen/:tripId/toi-uu" element={<BackendOptimizationSetupRoute />} />
            <Route path="/chuyen/:tripId/so-sanh" element={<p>Màn So sánh</p>} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

test('mở lại màn khi lần chạy đã xong: ở lại màn, có một dòng và lối sang So sánh', async () => {
  jobReply = () => COMPLETED
  reopenSetup()
  expect(await screen.findByText('Lần chạy gần nhất đã xong.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Xem các phương án' })).toHaveAttribute('href', '/chuyen/TRIP-0042/so-sanh?lan-chay=job-9')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.queryByText('Màn So sánh')).not.toBeInTheDocument()
  // Dải đã nói: thẻ hành động không in lại trạng thái và nhãn từng phương án
  expect(screen.queryByText('Hoàn thành')).not.toBeInTheDocument()
  expect(screen.queryByText('A')).not.toBeInTheDocument()
})

test('mở lại màn khi lần chạy trước còn kiện chưa xếp được: dải nói ra điều đó', async () => {
  jobReply = () => ({ body: envelope({ jobId: 'job-9', status: 'PARTIAL', planCount: 1 }) })
  reopenSetup()
  expect(await screen.findByText('Lần chạy gần nhất đã xong, còn kiện chưa xếp được.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Xem các phương án' })).toBeInTheDocument()
  expect(screen.queryByText('Xếp được một phần')).not.toBeInTheDocument()
})

test('mở lại màn khi đang chạy: hộp mở ngay; đóng hộp thì còn dải đang chạy và nút mở lại', async () => {
  reopenSetup()
  const dialog = await screen.findByRole('dialog')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng — vẫn chạy tiếp' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByText(/^00:(19|2\d)$/)).toBeInTheDocument()
  // Trên màn chỉ còn dải; đồng hồ đứng ngoài vùng `status` nên trình đọc màn hình không đọc lại mỗi giây
  expect(screen.queryByText('Đang tính toán')).not.toBeInTheDocument()
  expect(screen.queryByText('Đang xử lý tối ưu xếp hàng...')).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent(/^Đang chạy$/)
  // Nút đã mở hộp đang mờ: con trỏ sang nút mở lại, không rơi về đầu trang
  await waitFor(() => expect(screen.getByRole('button', { name: 'Mở lại hộp chạy' })).toHaveFocus())
  await userEvent.keyboard('{Enter}')
  expect(await screen.findByRole('dialog')).toBeInTheDocument()
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Mở lại hộp chạy' })).toHaveFocus())
})

test('đóng hộp của lần chạy không ra phương án: con trỏ về nút chạy', async () => {
  reopenSetup()
  await screen.findByRole('dialog')
  jobReply = () => ({ body: envelope({ jobId: 'job-9', status: 'FAILED' }) })
  await userEvent.click(await screen.findByRole('button', { name: 'Đóng' }, { timeout: 6000 }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Chạy tối ưu xếp hàng mới' })).toHaveFocus())
})

test('đóng hộp rồi lần chạy mới xong: ở lại màn, câu của dải đổi ngay trong vùng đang đọc', async () => {
  reopenSetup()
  await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Đóng — vẫn chạy tiếp' }))
  const status = screen.getByRole('status')
  jobReply = () => COMPLETED
  await waitFor(() => expect(status).toHaveTextContent(/^Lần chạy gần nhất đã xong\.$/), { timeout: 6000 })
  expect(status).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Xem các phương án' })).toBeInTheDocument()
  expect(screen.queryByText('Màn So sánh')).not.toBeInTheDocument()
})

test('mở lại Thiết lập khi lần chạy trước không có lời giải: không mở hộp, thẻ hành động nói lý do', async () => {
  jobReply = () => ({ body: envelope({ jobId: 'job-9', status: 'NO_SOLUTION' }) })
  reopenSetup()
  expect(await screen.findByText(/^Theo dữ liệu hiện tại của chuyến/)).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.queryByText('Lần chạy gần nhất đã xong.')).not.toBeInTheDocument()
})

test('đang xem thì lần chạy xong: tự sang So sánh', async () => {
  reopenSetup()
  await screen.findByRole('dialog')
  jobReply = () => COMPLETED
  expect(await screen.findByText('Màn So sánh', undefined, { timeout: 6000 })).toBeInTheDocument()
})

test('mất kết nối giữa chừng: giữ hình và số cũ, nói đang thử lại; có mạng lại thì tiếp tục', async () => {
  reopenSetup()
  const dialog = await screen.findByRole('dialog')
  expect(await within(dialog).findByText('140 / 150')).toBeInTheDocument()

  jobReply = () => { throw new TypeError('Failed to fetch') }
  expect(await within(dialog).findByText('Mất kết nối, đang thử lại. Lần chạy vẫn tiếp tục ở máy chủ.', undefined, { timeout: 4000 })).toBeInTheDocument()
  expect(within(dialog).getByText('140 / 150')).toBeInTheDocument()
  expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()

  jobReply = () => running(150)
  await waitFor(() => expect(within(dialog).getByText('150 / 150')).toBeInTheDocument(), { timeout: 6000 })
  expect(within(dialog).queryByText(/^Mất kết nối/)).not.toBeInTheDocument()
}, 20_000)

// Trình duyệt biết mình mất mạng thì TanStack Query tạm dừng lần đọc chứ không báo lỗi: không có lỗi nào để đếm
test('trình duyệt báo mất mạng: vẫn nói đang thử lại; có mạng lại thì tiếp tục', async () => {
  reopenSetup()
  const dialog = await screen.findByRole('dialog')
  expect(await within(dialog).findByText('140 / 150')).toBeInTheDocument()

  act(() => onlineManager.setOnline(false))
  expect(await within(dialog).findByText('Mất kết nối, đang thử lại. Lần chạy vẫn tiếp tục ở máy chủ.', undefined, { timeout: 4000 })).toBeInTheDocument()
  expect(within(dialog).getByText('140 / 150')).toBeInTheDocument()

  jobReply = () => running(150)
  act(() => onlineManager.setOnline(true))
  await waitFor(() => expect(within(dialog).getByText('150 / 150')).toBeInTheDocument(), { timeout: 4000 })
  expect(within(dialog).queryByText(/^Mất kết nối/)).not.toBeInTheDocument()
}, 20_000)

test('mất mạng đúng lúc lần chạy vừa xong: chờ đọc phương án, không nói là không có phương án nào', async () => {
  reopenSetup()
  const dialog = await screen.findByRole('dialog')
  expect(await within(dialog).findByText('140 / 150')).toBeInTheDocument()

  // Lần đọc trạng thái vẫn về kịp, lần đọc phương án ngay sau đó thì bị tạm dừng
  jobReply = () => { onlineManager.setOnline(false); return COMPLETED }
  expect(await within(dialog).findByText('Mất kết nối, đang thử lại. Lần chạy vẫn tiếp tục ở máy chủ.', undefined, { timeout: 4000 })).toBeInTheDocument()
  expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
  expect(within(dialog).getByText('Chờ tới lượt')).toBeInTheDocument()

  act(() => onlineManager.setOnline(true))
  expect(await screen.findByText('Màn So sánh', undefined, { timeout: 6000 })).toBeInTheDocument()
}, 20_000)
