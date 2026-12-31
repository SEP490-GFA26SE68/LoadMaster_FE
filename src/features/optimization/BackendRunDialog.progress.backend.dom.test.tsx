import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, stubBackend } from '@/test/fake-backend'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { BackendRunDialog } from './BackendRunDialog'
import { optimizationJobOf, type OptimizationJob, type OptimizationJobDto } from './load-plan-dto'
import { fetchOptimizationJob } from './load-plans-backend-api'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

/**
 * Hộp thoại chạy tối ưu máy chủ khi máy chủ báo tiến trình (`elapsedMs`, `progress`): đồng hồ so giới hạn và không lùi, các bước theo
 * `progress.stage` (bước cải thiện chỉ khi máy chủ báo), số sống đúng số máy chủ trả, hình theo phần kiện xếp được; máy chủ cũ không có
 * `progress` thì chỉ có bước mà trạng thái chứng minh; giá trị lạ bị bỏ; giảm chuyển động thì số đặt thẳng.
 */
const JOB: OptimizationJobDto = { jobId: 'job-1', status: 'RUNNING', timeLimitSec: 60, computationMs: null }

const INPUTS = { packageCount: 120, stopCount: 3, vehicleName: 'Xe tải 1,5 tấn · 51C-123.45' }

let media: MatchMediaControl | null = null

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  media?.restore()
  media = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function Shell({ children }: { children: ReactNode }) {
  return <I18nProvider><MemoryRouter>{children}</MemoryRouter></I18nProvider>
}

const dialog = (job: OptimizationJob | null) => (
  <Shell>
    <BackendRunDialog open onOpenChange={() => undefined} jobId="job-1" job={job} error={null} hasPlans={false} compareTo="/so-sanh" inputs={INPUTS} />
  </Shell>
)

/** Đọc job qua lớp API thật với `fetch` giả rồi đưa vào hộp thoại, như Thiết lập tối ưu. */
function FetchedDialog() {
  const job = useQuery({ queryKey: ['job'], queryFn: () => fetchOptimizationJob('job-1') })
  return <BackendRunDialog open onOpenChange={() => undefined} jobId="job-1" job={job.data ?? null} error={null} hasPlans={false} compareTo="/so-sanh" inputs={INPUTS} />
}

const steps = () => [...document.querySelectorAll<HTMLElement>('[data-server-step]')].map((item) => `${item.dataset.serverStep}:${item.dataset.state}`)

test('tiến trình đủ: bước, ghi chú, thuật toán, số sống, đầu vào; một vùng status chỉ nói bước', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/job-1': { body: envelope({
      ...JOB,
      elapsedMs: 12_000,
      progress: { stage: 'IMPROVING', algorithm: 'GA', layoutsTried: 42, totalPackages: 120, bestPlacedCount: 118, bestVolumePercent: '81.5', updatedAt: '2026-11-27T01:00:00Z' },
    }) },
  })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Shell><FetchedDialog /></Shell>
    </QueryClientProvider>,
  )
  await screen.findByText('118 / 120')
  expect(steps()).toEqual(['queue:done', 'build:done', 'improve:current', 'select:pending', 'save:pending'])
  expect(screen.getByText(/^Máy đổi chỗ, xoay và xếp lại từng nhóm kiện/)).toBeInTheDocument()
  const status = screen.getAllByRole('status')
  expect(status).toHaveLength(1)
  expect(status[0]).toHaveTextContent(/— Tìm cách xếp tốt hơn$/)
  const live = document.querySelector<HTMLElement>('[data-run-live]')!
  expect(within(live).getByText('42')).toBeInTheDocument()
  expect(within(document.querySelector<HTMLElement>('[data-run-best]')!).getByText('81,5%')).toBeInTheDocument()
  expect(screen.getByText('GA — giải thuật di truyền (giải mã bằng EP + DBLF)')).toBeInTheDocument()
  expect(document.querySelector('[data-run-elapsed]')).toHaveTextContent('00:12')
  expect(screen.getByText('Giới hạn 01:00')).toBeInTheDocument()
  expect(document.querySelector<HTMLElement>('[data-run-time-bar]')!.style.transform).toBe('scaleX(0.200)')
  const inputs = document.querySelector<HTMLElement>('[data-run-inputs]')!
  expect(within(inputs).getByText('120')).toBeInTheDocument()
  expect(inputs).toHaveTextContent('Xe tải 1,5 tấn · 51C-123.45')
  // Hình theo phần kiện xếp được: không còn dải chạy vòng
  expect(document.querySelector('[data-run-figure]')).toHaveAttribute('data-run-figure', 'determinate')
})

test('máy chủ cũ không có progress, elapsedMs: chỉ bước trạng thái chứng minh, không số sống, đồng hồ đếm từ lúc thấy job chạy', () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  const { rerender } = render(dialog(optimizationJobOf({ ...JOB, status: 'PENDING' })))
  expect(steps()).toEqual(['queue:current', 'compute:pending'])
  expect(document.querySelector('[data-run-clock]')).toBeNull()
  act(() => { vi.advanceTimersByTime(5000) })
  rerender(dialog(optimizationJobOf(JOB)))
  expect(steps()).toEqual(['queue:done', 'compute:current'])
  expect(document.querySelector('[data-run-live]')).toBeNull()
  expect(document.querySelector('[data-run-elapsed]')).toHaveTextContent('00:00')
  act(() => { vi.advanceTimersByTime(3000) })
  expect(document.querySelector('[data-run-elapsed]')).toHaveTextContent('00:03')
  expect(screen.getByRole('status')).not.toHaveTextContent('—')
})

test('đồng hồ neo theo elapsedMs, chạy tiếp ở trình duyệt, không lùi; quá giới hạn thì đang hoàn tất', () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  const { rerender } = render(dialog(optimizationJobOf({ ...JOB, elapsedMs: 4000 })))
  expect(document.querySelector('[data-run-elapsed]')).toHaveTextContent('00:04')
  act(() => { vi.advanceTimersByTime(2000) })
  expect(document.querySelector('[data-run-elapsed]')).toHaveTextContent('00:06')
  rerender(dialog(optimizationJobOf({ ...JOB, elapsedMs: 5000 })))
  expect(document.querySelector('[data-run-elapsed]')).toHaveTextContent('00:06')
  rerender(dialog(optimizationJobOf({ ...JOB, elapsedMs: 61_000 })))
  expect(document.querySelector('[data-run-elapsed]')).toHaveTextContent('01:01')
  expect(document.querySelector<HTMLElement>('[data-run-time-bar]')!.style.transform).toBe('scaleX(1.000)')
  expect(document.querySelector('[data-run-finishing]')).toHaveTextContent('Đã tới giới hạn thời gian')
})

test('giá trị lạ bị bỏ: bước lạ coi như không có, thuật toán lạ không có dòng, số âm không vẽ', () => {
  render(dialog(optimizationJobOf({
    ...JOB, elapsedMs: -3,
    progress: { stage: 'WARMING_UP', algorithm: 'QUANTUM', layoutsTried: -1, totalPackages: 120, bestPlacedCount: 500, bestVolumePercent: 140 },
  })))
  expect(steps()).toEqual(['queue:done', 'compute:current'])
  expect(screen.queryByText('Thuật toán đang chạy')).not.toBeInTheDocument()
  expect(screen.queryByText(/QUANTUM|WARMING_UP/)).not.toBeInTheDocument()
  expect(screen.queryByText('Xếp được nhiều nhất')).not.toBeInTheDocument()
  expect(screen.queryByText('Lấp đầy thùng')).not.toBeInTheDocument()
  expect(document.querySelector('[data-run-elapsed]')).toHaveTextContent('00:00')
})

test('hàng vượt sức chở: cách xếp nhiều kiện hơn có thể lấp đầy ít hơn, nhãn không gọi con số đó là cao nhất', () => {
  media = installMatchMedia({ '(prefers-reduced-motion: reduce)': true })
  render(dialog(optimizationJobOf({
    ...JOB,
    progress: {
      stage: 'IMPROVING', layoutsTried: 8, totalPackages: 162, bestPlacedCount: 53, bestVolumePercent: 63.9,
      trace: [[0.4, 21, 63.9, 240], [3.1, 53, 49.8, 240]],
    },
  })))
  expect(screen.getByText('53 / 162')).toBeInTheDocument()
  expect(screen.getByText('Lấp đầy thùng')).toBeInTheDocument()
  expect(screen.getByText('49,8%')).toBeInTheDocument()
  expect(screen.queryByText(/cao nhất/)).not.toBeInTheDocument()
})

test.each([
  ['LEASE_EXPIRED', 'Dịch vụ tối ưu dừng giữa chừng nên lần chạy này không có kết quả. Bạn có thể chạy lại ngay.'],
  ['JOB_INTERRUPTED', 'Dịch vụ tối ưu dừng giữa chừng nên lần chạy này không có kết quả. Bạn có thể chạy lại ngay.'],
  ['DISPATCH_EXPIRED', 'Dịch vụ tối ưu không nhận lần chạy này trong thời gian chờ. Bạn có thể chạy lại ngay.'],
  ['ENGINE_EXECUTION_FAILED', 'Dịch vụ tối ưu gặp lỗi khi tính. Bạn có thể chạy lại; nếu vẫn lỗi, gửi yêu cầu hỗ trợ kèm mã lần chạy.'],
])('lần chạy hỏng nói lý do theo mã của máy chủ: %s', (failureCode, reason) => {
  render(dialog(optimizationJobOf({ ...JOB, status: 'FAILED', failureCode })))
  expect(screen.getByRole('alert')).toHaveTextContent(`Thất bại. ${reason}`)
  expect(screen.queryByText(new RegExp(failureCode))).not.toBeInTheDocument()
})

test('hàng hoặc xe của chuyến vừa đổi: nói đúng lý do và bảo chạy lại, không ghi Thất bại', () => {
  render(dialog(optimizationJobOf({ ...JOB, status: 'FAILED', failureCode: 'TRIP_INPUT_CHANGED' })))
  expect(screen.getByRole('alert')).toHaveTextContent('Đã dừng vì hàng hoặc xe của chuyến vừa đổi. Lần chạy này không trừ credit. Chạy lại để xếp theo dữ liệu mới.')
  expect(screen.getByRole('alert')).not.toHaveTextContent('Thất bại')
})

test('mã hỏng lạ hay máy chủ không nói: chỉ ghi Thất bại, không in mã thô', () => {
  const { rerender } = render(dialog(optimizationJobOf({ ...JOB, status: 'FAILED', failureCode: 'UNRECOGNIZED' })))
  expect(screen.getByRole('alert')).toHaveTextContent(/^Thất bại$/)
  rerender(dialog(optimizationJobOf({ ...JOB, status: 'FAILED' })))
  expect(screen.getByRole('alert')).toHaveTextContent(/^Thất bại$/)
})

test('giảm chuyển động: số sống đặt thẳng giá trị mới, không đếm', () => {
  media = installMatchMedia({ '(prefers-reduced-motion: reduce)': true })
  const progress = (placed: number) => ({ stage: 'BUILDING', layoutsTried: placed, totalPackages: 120, bestPlacedCount: placed, bestVolumePercent: 40 })
  const { rerender } = render(dialog(optimizationJobOf({ ...JOB, progress: progress(10) })))
  expect(screen.getByText('10 / 120')).toBeInTheDocument()
  expect(steps()).toEqual(['queue:done', 'build:current', 'select:pending', 'save:pending'])
  rerender(dialog(optimizationJobOf({ ...JOB, progress: progress(97) })))
  expect(screen.getByText('97 / 120')).toBeInTheDocument()
})

test('vừa xong, phương án còn đang đọc: hình và số đứng yên ở lần đọc cuối, mọi bước đã xong', () => {
  media = installMatchMedia({ '(prefers-reduced-motion: reduce)': true })
  const at = (status: string) => (
    <Shell>
      <BackendRunDialog
        open onOpenChange={() => undefined} jobId="job-1" error={null} hasPlans={false} compareTo="/so-sanh" inputs={INPUTS} settling
        job={optimizationJobOf({ ...JOB, status, elapsedMs: 40_000, progress: { stage: 'SAVING', layoutsTried: 12, totalPackages: 120, bestPlacedCount: 120, bestVolumePercent: 81.5 } })}
      />
    </Shell>
  )
  const figure = () => document.querySelector<HTMLElement>('[data-run-figure]')!
  const view = render(at('RUNNING'))
  const before = figure().outerHTML
  expect(figure().dataset.runFigure).toBe('determinate')
  view.rerender(at('COMPLETED'))
  expect(figure().outerHTML).toBe(before)
  expect(document.querySelector('[data-run-live]')).toHaveTextContent('12')
  expect(steps()).toEqual(['queue:done', 'build:done', 'select:done', 'save:done'])
})

test('đã xong: không còn bước, đồng hồ hay số sống; thời gian tính viết bằng giây', () => {
  render(dialog(optimizationJobOf({ ...JOB, status: 'COMPLETED', computationMs: 60_000, packedPlanCount: 3, elapsedMs: 60_000,
    progress: { stage: 'SAVING', totalPackages: 120, bestPlacedCount: 120 } })))
  expect(document.querySelector('[data-server-step]')).toBeNull()
  expect(document.querySelector('[data-run-clock]')).toBeNull()
  expect(document.querySelector('[data-run-live]')).toBeNull()
  expect(document.querySelector('[data-run-computation]')).toHaveTextContent('60,0 giây')
})

const VEHICLE_SIZE = { length: 7.2, width: 2.35, height: 2.4 }
const SEARCHING = {
  stage: 'IMPROVING', algorithm: 'GA', layoutsTried: 412, totalPackages: 120, bestPlacedCount: 120, bestVolumePercent: 81.5, bestUsedLengthCm: 512,
  search: { evaluations: 38_416, elapsedSec: 19, budgetSec: 40 },
}

const runningDialog = (progress: Record<string, unknown> | null, elapsedMs = 12_000) => (
  <Shell>
    <BackendRunDialog
      open onOpenChange={() => undefined} jobId="job-1" error={null} hasPlans={false} compareTo="/so-sanh"
      job={optimizationJobOf({ ...JOB, elapsedMs, ...(progress === null ? {} : { progress }) } as OptimizationJobDto)}
      inputs={{ ...INPUTS, vehicleSize: VEHICLE_SIZE, creditCost: 2 }}
    />
  </Shell>
)

test('vùng status chỉ đổi theo bước: số mới của cùng một bước không đổi câu', () => {
  const { rerender } = render(runningDialog(SEARCHING))
  const status = screen.getByRole('status')
  const changes: string[] = []
  const observer = new MutationObserver(() => changes.push(status.textContent ?? ''))
  observer.observe(status, { childList: true, characterData: true, subtree: true })
  const before = status.textContent
  rerender(runningDialog({ ...SEARCHING, layoutsTried: 500, bestUsedLengthCm: 498, search: { evaluations: 40_002, elapsedSec: 21, budgetSec: 40 } }, 14_000))
  expect(screen.getByRole('status').textContent).toBe(before)
  expect(observer.takeRecords()).toHaveLength(0)
  rerender(runningDialog({ ...SEARCHING, stage: 'SELECTING', algorithm: null }, 30_000))
  expect(screen.getByRole('status')).toHaveTextContent(/— Chọn phương án$/)
  expect(screen.getAllByRole('status')).toHaveLength(1)
  observer.disconnect()
})

test('câu dưới hình nói đúng hình đang vẽ: chưa có số thì không có câu, có số thì là hình minh hoạ kèm chiều dài đã dùng', () => {
  const { rerender } = render(runningDialog(null))
  expect(document.querySelector('[data-run-figure]')).toHaveAttribute('data-run-figure', 'indeterminate')
  expect(document.querySelector('[data-run-caption]')).toBeNull()
  expect(document.querySelectorAll('[data-run-column]')).toHaveLength(0)
  rerender(runningDialog(SEARCHING))
  expect(document.querySelector('[data-run-figure]')).toHaveAttribute('data-run-figure', 'determinate')
  expect(document.querySelector('[data-run-caption]')).toHaveTextContent('Hình minh hoạ theo số kiện đã xếp được')
  expect(document.querySelectorAll('[data-run-column]').length).toBeGreaterThan(0)
  expect(document.querySelector('[data-run-used-length]')).toHaveTextContent('512 cm / 720 cm')
})

test('cạnh tên thuật toán có một câu theo mã và lối mở "Cách hệ thống tính" bằng bàn phím, nói theo hạng của lần chạy', async () => {
  const user = userEvent.setup()
  const job = optimizationJobOf({ ...JOB, elapsedMs: 12_000, runAlgorithm: 'EP_DBLF', progress: { ...SEARCHING, algorithm: 'EP_DBLF' } })
  const { rerender } = render(dialog(job))
  expect(document.querySelector('[data-run-algorithm-note]')).toHaveTextContent('Đặt lần lượt từng kiện vào góc trống hợp lệ sâu nhất, rồi thấp nhất.')
  const toggle = screen.getByRole('button', { name: 'Cách hệ thống tính' })
  toggle.focus()
  await user.keyboard('{Enter}')
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByText(/^Gói Cơ bản không có bước này/)).toBeInTheDocument()
  // Lần đọc sau đổi thuật toán: khối đang mở vẫn mở
  rerender(dialog(optimizationJobOf({ ...JOB, elapsedMs: 14_000, runAlgorithm: 'EP_DBLF', progress: { ...SEARCHING, algorithm: 'SA_V2' } })))
  expect(screen.getByRole('button', { name: 'Cách hệ thống tính' })).toHaveAttribute('aria-expanded', 'true')
  expect(document.querySelector('[data-run-algorithm-note]')).toHaveTextContent(/^Dựng vài cách xếp triển vọng/)
  await user.keyboard('{Enter}')
  expect(screen.queryByText(/^Gói Cơ bản không có bước này/)).not.toBeInTheDocument()
})

test('mã thuật toán lạ hay máy chủ chưa báo: không có câu giải thích, vẫn mở được "Cách hệ thống tính"', () => {
  render(dialog(optimizationJobOf({ ...JOB, progress: { ...SEARCHING, algorithm: 'QUANTUM' } })))
  expect(document.querySelector('[data-run-algorithm-note]')).toBeNull()
  expect(screen.getByRole('button', { name: 'Cách hệ thống tính' })).toBeInTheDocument()
})

test('đang tìm: thanh giây tìm kiếm và lượt tìm là số của máy chủ; dòng credit khi biết', () => {
  render(runningDialog(SEARCHING))
  const live = document.querySelector<HTMLElement>('[data-run-live]')!
  expect(live).toHaveTextContent('19 / 40 giây tìm kiếm')
  expect(within(live).getByText('38.416')).toBeInTheDocument()
  expect(document.querySelector<HTMLElement>('[data-run-search-bar]')!.style.transform).toBe('scaleX(0.475)')
  expect(within(document.querySelector<HTMLElement>('[data-run-inputs]')!).getByText('Credit của lần chạy')).toBeInTheDocument()
})

test('đường kết quả của máy chủ có câu đọc được; máy chủ cũ thì không có vòng tìm, chiều dài hay đường', () => {
  const trace = [[1.2, 120, 74, 640], [9.4, 120, 79, 560], [18.8, 120, 81.5, 512]]
  const { rerender } = render(runningDialog({ ...SEARCHING, trace }, 19_000))
  expect(document.querySelector('[data-run-trace]')).toHaveTextContent('Sau 19 giây, chiều dài đã dùng đi từ 640 cm tới 512 cm.')
  rerender(<Shell><BackendRunDialog
    open onOpenChange={() => undefined} jobId="job-2" error={null} hasPlans={false} compareTo="/so-sanh" inputs={INPUTS}
    job={optimizationJobOf({ ...JOB, jobId: 'job-2', elapsedMs: 12_000, progress: { stage: 'BUILDING', layoutsTried: 4, totalPackages: 120, bestPlacedCount: 90, bestVolumePercent: 61 } })}
  /></Shell>)
  expect(document.querySelector('[data-run-best]')).toHaveTextContent('90 / 120 kiện')
  expect(document.querySelector('[data-run-used-length]')).toBeNull()
  expect(document.querySelector('[data-run-search-bar]')).toBeNull()
  expect(document.querySelector('[data-run-trace]')?.querySelector('svg') ?? null).toBeNull()
  expect(document.body.textContent).not.toMatch(/undefined|NaN|null/)
})

test('hết giờ tính: hình thu còn một dải với số cuối cùng', () => {
  render(dialog(optimizationJobOf({ ...JOB, status: 'TIMEOUT', elapsedMs: 60_000, progress: { stage: 'IMPROVING', totalPackages: 120, bestPlacedCount: 97, bestVolumePercent: 70 } })))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(document.querySelector('[data-run-best]')).toHaveTextContent('97 / 120 kiện')
  expect(document.querySelector('[data-server-step]')).toBeNull()
})
