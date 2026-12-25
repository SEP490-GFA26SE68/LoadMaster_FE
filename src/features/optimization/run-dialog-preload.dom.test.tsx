import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { viewerPageChunk } from '@/features/viewer3d/viewer-page-chunk'
import { I18nProvider } from '@/lib/i18n'
import { BackendRunDialog } from './BackendRunDialog'
import { DEFAULT_SETUP } from './optimization-request'
import { OptimizationRunDialog } from './OptimizationRunDialog'

/** Chờ lần chạy tối ưu là quãng rảnh ngay trước khi mở Planner: gói 3D về trong lúc đó thì bấm mở là có hình. */
vi.mock('@/features/viewer3d/viewer-page-chunk', () => ({ viewerPageChunk: { preload: vi.fn() } }))

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  vi.useRealTimers()
  vi.mocked(viewerPageChunk.preload).mockClear()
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
  'hộp chạy tối ưu của %s tải sẵn Planner trong lúc chờ kết quả',
  (_source, dialog) => {
    render(<I18nProvider><MemoryRouter>{dialog}</MemoryRouter></I18nProvider>)
    expect(viewerPageChunk.preload).not.toHaveBeenCalled()
    vi.advanceTimersByTime(3_000)
    expect(viewerPageChunk.preload).toHaveBeenCalledTimes(1)
  },
)
