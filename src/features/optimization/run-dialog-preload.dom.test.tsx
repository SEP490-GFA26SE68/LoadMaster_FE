import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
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
afterEach(() => { vi.useRealTimers() })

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

test('màn Thiết lập tối ưu của kho mẫu tải sẵn So sánh rồi Planner khi chưa chạy', async () => {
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
  await waitFor(() => expect(screen.getByRole('button', { name: 'Tối ưu' })).toBeEnabled())
  await waitFor(() => expect(planner).toHaveBeenCalledTimes(1), { timeout: 4000 })
  expect(comparison).toHaveBeenCalledTimes(1)
  expect(comparison.mock.invocationCallOrder[0]).toBeLessThan(planner.mock.invocationCallOrder[0] ?? 0)
})
