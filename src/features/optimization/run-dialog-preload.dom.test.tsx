import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { viewerPageChunk } from '@/features/viewer3d/viewer-page-chunk'
import { I18nProvider } from '@/lib/i18n'
import { BackendRunDialog } from './BackendRunDialog'
import { comparisonPageChunk } from './comparison-page-chunk'
import { DEFAULT_SETUP } from './optimization-request'
import { OptimizationRunDialog } from './OptimizationRunDialog'
import { OptimizationSetupPage } from './OptimizationSetupPage'
import { mockRunDialogChunk } from './run-dialog-chunk'

/**
 * Hai màn mở sau lần chạy — So sánh rồi Planner — có gói về trước, nhưng không chạy mã của gói nào giữa lúc hộp chạy đang có hình chuyển
 * động (khung dài 20 tới 40 ms, máy chậm hơn 100 ms): màn Thiết lập tải sẵn lúc nghỉ, hộp chạy thì không.
 */
vi.mock('@/features/viewer3d/viewer-page-chunk', () => ({ viewerPageChunk: { preload: vi.fn() } }))
vi.mock('./comparison-page-chunk', () => ({ comparisonPageChunk: { preload: vi.fn() } }))

const planner = vi.mocked(viewerPageChunk.preload)
const comparison = vi.mocked(comparisonPageChunk.preload)

beforeEach(() => {
  planner.mockClear()
  comparison.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'connection')
})

const SERVER_RUN = (
  <BackendRunDialog open onOpenChange={() => {}} jobId="job-1" job={null} error={null} hasPlans={false} compareTo="/so-sanh" />
)
const SAMPLE_RUN = (
  <OptimizationRunDialog
    progress={null}
    context={{ tripId: 'TRIP-2026-0914', vehicleName: 'Truck 6m', total: 10, values: DEFAULT_SETUP, credit: null }}
    onCancel={() => {}}
  />
)

test.each<[string, ReactElement]>([['máy chủ', SERVER_RUN], ['kho mẫu', SAMPLE_RUN]])(
  'hộp chạy tối ưu của %s không tải gói của màn nào giữa lúc đang chạy',
  (_source, dialog) => {
    vi.useFakeTimers()
    render(<I18nProvider><MemoryRouter>{dialog}</MemoryRouter></I18nProvider>)
    vi.advanceTimersByTime(10_000)
    expect(comparison).not.toHaveBeenCalled()
    expect(planner).not.toHaveBeenCalled()
  },
)

function openSampleSetup() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter initialEntries={['/chuyen/TRIP-2026-0914/toi-uu']}>
          <Routes>
            <Route path="/chuyen/:tripId/toi-uu" element={<OptimizationSetupPage />} />
          </Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

test('màn Thiết lập tối ưu của kho mẫu tải sẵn hộp chạy, So sánh rồi Planner khi chưa chạy', async () => {
  const dialog = vi.spyOn(mockRunDialogChunk, 'load')
  openSampleSetup()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Tối ưu' })).toBeEnabled())
  await waitFor(() => expect(planner).toHaveBeenCalledTimes(1), { timeout: 4000 })
  expect(dialog).toHaveBeenCalledTimes(1)
  expect(comparison).toHaveBeenCalledTimes(1)
  const order = [dialog, comparison, planner].map((loader) => loader.mock.invocationCallOrder[0])
  expect(order).toEqual([...order].sort((a = 0, b = 0) => a - b))
})

test('bật tiết kiệm dữ liệu: không tải sẵn gói nào, bấm Tối ưu thì hộp chạy mới tải và mở', async () => {
  Object.defineProperty(navigator, 'connection', { configurable: true, value: { saveData: true } })
  vi.spyOn(mockRunDialogChunk, 'ready').mockReturnValue(null)
  const dialog = vi.spyOn(mockRunDialogChunk, 'load')
  openSampleSetup()
  const start = await screen.findByRole('button', { name: 'Tối ưu' })
  await waitFor(() => expect(start).toBeEnabled())
  await new Promise((resolve) => { setTimeout(resolve, 1200) })
  expect([dialog.mock.calls.length, comparison.mock.calls.length, planner.mock.calls.length]).toEqual([0, 0, 0])
  await userEvent.click(start)
  expect(dialog).toHaveBeenCalled()
  expect(await screen.findByRole('dialog')).toBeInTheDocument()
})
