import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { stopColor } from '@/lib/stops'
import { envelope, stubBackend, type FakeReply } from '@/test/fake-backend'
import { BackendOptimizationSetupRoute } from './BackendOptimizationSetupPage'
import { saveOptimizationAction } from './initial-optimization-action'

/**
 * Cách xếp thật trong lúc chạy: máy chủ gửi `progress.layoutSeq` thì hộp đọc `…/best-layout` một lần cho mỗi số mới và vẽ đúng các kiện đó;
 * vắng số, đọc lỗi hay gói sai dạng thì hình là khối mẫu. Câu dưới hình luôn nói đúng thứ đang vẽ.
 */
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))
vi.mock('@/features/auth/AuthProvider', async original => ({ ...await original<typeof import('@/features/auth/AuthProvider')>(), useCurrentUser: () => ({ id: 'test-user', companyId: 'test-company' }) }))

const SAMPLE = 'Hình minh hoạ theo số kiện đã xếp được'

type Progress = Record<string, unknown>
const running = (progress: Progress): FakeReply => ({
  body: envelope({
    jobId: 'job-9', status: 'RUNNING', elapsedMs: 19_000, timeLimitSec: 90,
    progress: { stage: 'IMPROVING', algorithm: 'GA', layoutsTried: 40, totalPackages: 4, bestPlacedCount: 3, bestVolumePercent: '12.5', bestUsedLengthCm: 100, ...progress },
  }),
})
/** Ba kiện sát vách trước, hai điểm giao (đơn vị 0,1 cm). */
const THREE = [[0, 0, 0, 1000, 800, 900, 2], [0, 800, 0, 1000, 800, 900, 2], [0, 0, 900, 1000, 800, 900, 1]]

let progress: Progress
let layout: () => FakeReply
let layoutReads: number

beforeEach(() => {
  sessionStorage.clear()
  connectApiAuth(() => Promise.resolve('token-1'))
  progress = {}
  layoutReads = 0
  layout = () => ({ body: envelope({ layoutSeq: progress.layoutSeq, boxes: THREE }) })
  stubBackend({
    'GET /api/trips/42/detail': { body: envelope({ trip: { id: 42, tripCode: 'TRIP-0042', status: 'PLANNED', vehicleId: 3, vehicleName: 'Xe thử' }, stops: [{ id: 91, stopSequence: 1 }] }) },
    'GET /api/trips/42/load-plans': { body: envelope({ tripId: 42, approvedPlanId: null, plans: [] }) },
    'GET /api/vehicles/3/config': { body: envelope({ vehicleId: 3, vehicleName: 'Xe thử', licensePlate: '51C-000.01', innerLength: 720, innerWidth: 235, innerHeight: 240, maxPayloadKg: 8000, obstacles: [] }) },
    'GET /api/trips/optimization-jobs/job-9': () => running(progress),
    'GET /api/trips/optimization-jobs/job-9/best-layout': () => { layoutReads += 1; return layout() },
  })
  saveOptimizationAction({ userId: 'test-user', companyId: 'test-company', tripId: '42' }, {
    key: crypto.randomUUID(), request: { tripId: '42' }, jobId: 'job-9', dispatchStatus: 'ACCEPTED',
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function openDialog() {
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

const caption = () => document.querySelector('[data-run-caption]')?.textContent ?? ''
const figure = () => document.querySelector('[data-run-figure]')?.getAttribute('data-run-figure') ?? null
const packages = () => document.querySelectorAll('[data-run-package]').length

test('máy chủ không gửi layoutSeq: không gọi best-layout, hình là khối mẫu', async () => {
  openDialog()
  // Lần dựng đầu của tệp nạp cả màn Thiết lập tối ưu: máy bận thì quá một giây
  await waitFor(() => expect(caption()).toBe(SAMPLE), { timeout: 5_000 })
  expect(figure()).toBe('determinate')
  expect(packages()).toBe(0)
  expect(layoutReads).toBe(0)
})

test('có layoutSeq: vẽ đúng các kiện máy chủ gửi, câu dưới hình nói đó là cách xếp thật', async () => {
  progress = { layoutSeq: 1 }
  openDialog()
  await waitFor(() => expect(packages()).toBe(3))
  expect(figure()).toBe('real')
  expect(caption()).toContain('Cách xếp tốt nhất tới lúc này')
  expect(caption()).not.toContain(SAMPLE)
  // Chú giải: màu đi cùng số điểm giao, chấm là hình tròn SVG như bánh xe — trình duyệt không phải dịch thêm shader cho ô bo góc
  const dots = [...document.querySelectorAll('[data-run-legend] svg')]
  expect(dots.map((dot) => [dot.querySelector('circle')?.getAttribute('fill'), dot.textContent])).toEqual([[stopColor(1), '1'], [stopColor(2), '2']])
})

test('cùng một layoutSeq chỉ đọc một lần, số mới thì đọc lại; bước sau thiếu số vẫn giữ hình đang có', async () => {
  progress = { layoutSeq: 1 }
  openDialog()
  await waitFor(() => expect(packages()).toBe(3))
  // Vài lượt đọc trạng thái nữa: số không đổi thì không đọc lại gói
  await new Promise((resolve) => setTimeout(resolve, 2_300))
  expect(layoutReads).toBe(1)

  progress = { layoutSeq: 2, bestPlacedCount: 4 }
  layout = () => ({ body: envelope({ layoutSeq: 2, boxes: [...THREE, [1000, 0, 0, 1000, 800, 900, 1]] }) })
  await waitFor(() => expect(packages()).toBe(4), { timeout: 5_000 })
  expect(layoutReads).toBe(2)

  progress = { stage: 'SAVING', algorithm: null, bestPlacedCount: 4 }
  await screen.findByText(/Kiểm lại và lưu kết quả/, { selector: '[role="status"]' }, { timeout: 5_000 })
  expect(packages()).toBe(4)
  expect(layoutReads).toBe(2)
})

test('đọc best-layout lỗi hay gói sai dạng: về khối mẫu, không báo lỗi, lần chạy vẫn đọc tiếp', async () => {
  progress = { layoutSeq: 1 }
  layout = () => ({ status: 404, body: { success: false, message: 'Not found' } })
  openDialog()
  await waitFor(() => expect(layoutReads).toBe(1))
  await waitFor(() => expect(caption()).toBe(SAMPLE))
  expect(figure()).toBe('determinate')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  progress = { layoutSeq: 2 }
  layout = () => ({ body: envelope({ layoutSeq: 2, boxes: [[0, 0, 0, 1000]] }) })
  await waitFor(() => expect(layoutReads).toBe(2), { timeout: 5_000 })
  expect(caption()).toBe(SAMPLE)
  expect(packages()).toBe(0)
})
