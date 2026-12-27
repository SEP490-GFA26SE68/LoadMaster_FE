import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { toast } from 'sonner'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { viewerPageChunk } from '@/features/viewer3d/viewer-page-chunk'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend, type FakeReply } from '@/test/fake-backend'
import { BackendOptimizationSetupRoute } from './BackendOptimizationSetupPage'
import { BackendRunDialog } from './BackendRunDialog'
import { saveOptimizationAction } from './initial-optimization-action'
import { backendRunDialogChunk } from './run-dialog-chunk'

/** Hộp chạy đọc máy chủ một, hai giây một lần: chỉ hộp đổi, các thẻ của màn đứng sau hộp không vẽ lại theo. */
const drawn = vi.hoisted(() => ({ card: 0 }))
vi.mock('./BackendRunHistoryCard', () => ({
  BackendRunHistoryCard: () => {
    drawn.card += 1
    return <p>Các lần chạy trước</p>
  },
}))
vi.mock('@/features/viewer3d/viewer-page-chunk', () => ({ viewerPageChunk: { preload: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() } }))
const card = vi.hoisted(() => ({ software: false }))
vi.mock('@/features/viewer3d/software-renderer', () => ({ canCreateWebGL: () => true, usesSoftwareRenderer: () => card.software }))
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))
vi.mock('@/features/auth/AuthProvider', async original => ({ ...await original<typeof import('@/features/auth/AuthProvider')>(), useCurrentUser: () => ({ id: 'test-user', companyId: 'test-company' }) }))

const running = (placed: number): FakeReply => ({
  body: envelope({
    jobId: 'job-9', status: 'RUNNING', elapsedMs: 1000 * placed, timeLimitSec: 300,
    progress: { stage: 'BUILDING', algorithm: 'GA', layoutsTried: 40, totalPackages: 150, bestPlacedCount: placed, bestVolumePercent: '70' },
  }),
})

let placed: number

beforeEach(() => {
  sessionStorage.clear()
  placed = 120
  connectApiAuth(() => Promise.resolve('token-1'))
  stubBackend({
    'GET /api/trips/42/detail': { body: envelope({ trip: { id: 42, tripCode: 'TRIP-0042', status: 'PLANNED' }, stops: [{ id: 91, stopSequence: 1 }] }) },
    'GET /api/trips/optimization-jobs/job-9': () => running(placed),
  })
  saveOptimizationAction({ userId: 'test-user', companyId: 'test-company', tripId: '42' }, {
    key: crypto.randomUUID(), request: { tripId: '42' }, jobId: 'job-9', dispatchStatus: 'ACCEPTED',
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function openSetup() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter initialEntries={['/chuyen/42/toi-uu']}>
          <Routes>
            <Route path="/chuyen/:tripId/toi-uu" element={<BackendOptimizationSetupRoute />} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

test('mỗi lần đọc trạng thái: số trong hộp đổi, các thẻ sau hộp không vẽ lại', async () => {
  openSetup()
  // Lần tải gói hộp chạy đầu tiên của file có thể quá một giây khi chạy cùng các file khác
  const dialog = await screen.findByRole('dialog', undefined, { timeout: 5000 })
  expect(await within(dialog).findByText('120 / 150')).toBeInTheDocument()
  // Các truy vấn phụ của lần mở (xe, sức chở…) đã xong trước khi đếm
  await new Promise((resolve) => setTimeout(resolve, 300))
  const before = drawn.card
  expect(before).toBeGreaterThan(0)
  for (const next of [131, 142]) {
    placed = next
    expect(await within(dialog).findByText(`${next} / 150`, undefined, { timeout: 4000 })).toBeInTheDocument()
  }
  expect(drawn.card).toBe(before)
})

test('gói hộp chạy chưa về: dải "Đang chạy" nói thay, gói về thì hộp mở', async () => {
  let arrive!: (dialog: typeof BackendRunDialog) => void
  vi.spyOn(backendRunDialogChunk, 'ready').mockReturnValue(null)
  vi.spyOn(backendRunDialogChunk, 'load').mockReturnValue(new Promise((resolve) => { arrive = resolve }))
  openSetup()
  expect(await screen.findByText('Đang chạy')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await act(async () => arrive(BackendRunDialog))
  expect(await within(await screen.findByRole('dialog')).findByText('120 / 150')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Mở lại hộp chạy' })).not.toBeInTheDocument()
})

test('tải gói hộp chạy hỏng: màn và lần chạy còn nguyên, bấm "Mở lại hộp chạy" thì tải lại', async () => {
  const load = vi.spyOn(backendRunDialogChunk, 'load').mockRejectedValue(new Error('Failed to fetch dynamically imported module'))
  vi.spyOn(backendRunDialogChunk, 'ready').mockReturnValue(null)
  openSetup()
  const reopen = await screen.findByRole('button', { name: 'Mở lại hộp chạy' })
  expect(screen.getByText('Các lần chạy trước')).toBeInTheDocument()
  expect(toast.error).not.toHaveBeenCalled()
  await userEvent.click(reopen)
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Chưa mở được hộp chạy. Kiểm tra mạng rồi bấm lại.'))
  load.mockResolvedValue(BackendRunDialog)
  await userEvent.click(screen.getByRole('button', { name: 'Mở lại hộp chạy' }))
  expect(await screen.findByRole('dialog')).toBeInTheDocument()
})

test('hộp chạy đang mở thì gói 3D của Planner chưa tải; đóng hộp thì tải', async () => {
  openSetup()
  const dialog = await screen.findByRole('dialog')
  expect(await within(dialog).findByText('120 / 150')).toBeInTheDocument()
  vi.mocked(viewerPageChunk.preload).mockClear()
  await new Promise((resolve) => setTimeout(resolve, 2000))
  expect(viewerPageChunk.preload).not.toHaveBeenCalled()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng — vẫn chạy tiếp' }))
  await waitFor(() => expect(viewerPageChunk.preload).toHaveBeenCalledTimes(1), { timeout: 4000 })
})

test('mở hộp: vỏ hộp và câu trạng thái hiện trước, hình và số dựng ở lượt vẽ nền kế tiếp', async () => {
  const commits: { status: boolean; figure: boolean }[] = []
  const observer = new MutationObserver(() => {
    const dialog = document.querySelector('[role="dialog"]')
    if (dialog !== null) commits.push({ status: dialog.querySelector('[role="status"]') !== null, figure: dialog.querySelector('[data-run-figure]') !== null })
  })
  observer.observe(document.body, { childList: true, subtree: true })
  openSetup()
  expect(await screen.findByText('120 / 150')).toBeInTheDocument()
  observer.disconnect()
  expect(commits[0]).toEqual({ status: true, figure: false })
  expect(commits.at(-1)).toEqual({ status: true, figure: true })
})

test.each([[true], [false]])('hộp chạy nhận chế độ nhẹ theo card đồ hoạ của máy (vẽ bằng bộ xử lý: %s)', async (software) => {
  card.software = software
  openSetup()
  const dialog = await screen.findByRole('dialog')
  expect(await within(dialog).findByText('120 / 150')).toBeInTheDocument()
  await new Promise((resolve) => setTimeout(resolve, 1500))
  expect(dialog.hasAttribute('data-run-light')).toBe(software)
})
