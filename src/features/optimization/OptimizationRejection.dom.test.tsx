import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import type { Role } from '@/types/user'
import { restoreOptimizationAction, saveOptimizationAction } from './initial-optimization-action'

const identity = vi.hoisted(() => ({ user: { id: 'user-a', companyId: 'company-a', role: 'dispatcher' as Role } }))
vi.mock('@/features/auth/AuthProvider', async importOriginal => ({
  ...await importOriginal<typeof import('@/features/auth/AuthProvider')>(),
  useCurrentUser: () => identity.user,
  useAuthSafe: () => ({ user: identity.user }),
}))
vi.mock('@/lib/backend-config', () => ({ backendConfig: { apiUrl: 'http://fixture.test' }, usesBackend: () => false }))
vi.mock('./optimization-api', () => ({ createBackendOptimizationJob: vi.fn() }))
vi.mock('./backend-optimization-api', () => ({ fetchBackendOptimizationJob: vi.fn(), fetchBackendLoadPlans: vi.fn().mockResolvedValue([]) }))
import { createBackendOptimizationJob } from './optimization-api'
import { fetchBackendOptimizationJob } from './backend-optimization-api'
import { BackendInitialActionPanel } from './BackendInitialActionPanel'

const scope = { userId: 'user-a', companyId: 'company-a', tripId: '7' }
const jobId = '41858661-1c23-372e-9329-e09660e2648b'
const CODES = ['PK-01', 'PK-02', 'PK-03', 'PK-04', 'PK-05', 'PK-06', 'PK-07']

function mount() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <I18nProvider><MemoryRouter><BackendInitialActionPanel tripId="7" /></MemoryRouter></I18nProvider>
  </QueryClientProvider>)
}
const runButton = () => screen.getByRole('button', { name: /^Chạy tối ưu/ })
const orientationError = (params: Record<string, unknown>) => new ApiError('PACKAGE_ORIENTATION_INVALID', { status: 400, params })

beforeEach(() => {
  sessionStorage.clear(); vi.clearAllMocks()
  identity.user = { id: 'user-a', companyId: 'company-a', role: 'dispatcher' }
})

test('orientation rejection lists five codes linking to the Package pool, says how many more, and the next click is a fresh action', async () => {
  vi.mocked(createBackendOptimizationJob).mockRejectedValueOnce(orientationError({
    tripId: 7, packageIds: CODES.map((_, i) => i + 1), packageCodes: CODES, invalidCount: 60,
  }))
  mount(); fireEvent.click(runButton())
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('60 kiện mang Hướng đặt không hợp lệ nên lần chạy chưa bắt đầu và không trừ credit.')
  const links = within(alert).getAllByRole('link')
  expect(links.map((link) => link.textContent)).toEqual(CODES.slice(0, 5))
  expect(links[0]).toHaveAttribute('href', '/kien-hang?q=PK-01')
  expect(alert).toHaveTextContent('và 55 kiện khác')
  expect(restoreOptimizationAction(scope)).toBeNull()
  vi.mocked(createBackendOptimizationJob).mockResolvedValueOnce({ job_id: jobId, dispatch_status: 'ACCEPTED' })
  vi.mocked(fetchBackendOptimizationJob).mockResolvedValue({ jobId, status: 'RUNNING' })
  await waitFor(() => expect(runButton()).toBeEnabled())
  fireEvent.click(runButton())
  await waitFor(() => expect(createBackendOptimizationJob).toHaveBeenCalledTimes(2))
  const [first, second] = vi.mocked(createBackendOptimizationJob).mock.calls
  expect(second?.[1]).not.toBe(first?.[1])
})

test('a viewer who cannot open the Package pool sees the codes as text, without links', async () => {
  identity.user = { ...identity.user, role: 'companyAdmin' }
  vi.mocked(createBackendOptimizationJob).mockRejectedValueOnce(orientationError({ tripId: 7, packageIds: [1], packageCodes: ['PK-01'], invalidCount: 1 }))
  mount(); fireEvent.click(runButton())
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('PK-01')
  expect(within(alert).queryByRole('link')).not.toBeInTheDocument()
  expect(alert).not.toHaveTextContent('kiện khác')
})

test('wrong-shaped parameters give the generic sentence, never raw server text', async () => {
  vi.mocked(createBackendOptimizationJob).mockRejectedValueOnce(orientationError({ tripId: 7, packageIds: 'x', packageCodes: ['<b>raw</b>'], invalidCount: 'many' }))
  mount(); fireEvent.click(runButton())
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('Có kiện của chuyến mang Hướng đặt không hợp lệ nên lần chạy chưa bắt đầu và không trừ credit.')
  expect(alert).not.toHaveTextContent('raw')
  expect(within(alert).getByRole('link', { name: 'Mở Kho kiện' })).toHaveAttribute('href', '/kien-hang')
})

test('"Check status again" is offered only while the job has not finished', async () => {
  saveOptimizationAction(scope, { key: crypto.randomUUID(), request: { tripId: '7' }, jobId })
  vi.mocked(fetchBackendOptimizationJob).mockResolvedValue({ jobId, status: 'RUNNING' })
  mount()
  expect(await screen.findByRole('button', { name: 'Kiểm tra lại trạng thái' })).toBeInTheDocument()
  vi.mocked(fetchBackendOptimizationJob).mockResolvedValue({ jobId, status: 'FAILED' })
  fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra lại trạng thái' }))
  await screen.findByText('Thất bại')
  expect(screen.queryByRole('button', { name: 'Kiểm tra lại trạng thái' })).not.toBeInTheDocument()
})

test.each([
  ['STOP_ORDER_CHANGED', 'Đã dừng vì thứ tự điểm giao vừa đổi. Lần chạy này không trừ credit. Chạy lại để xếp theo thứ tự mới.'],
  ['TRIP_INPUT_CHANGED', 'Đã dừng vì hàng hoặc xe của chuyến vừa đổi. Lần chạy này không trừ credit. Chạy lại để xếp theo dữ liệu mới.'],
])('a run stopped because its input changed says so and lets the user run again: %s', async (failureCode, reason) => {
  saveOptimizationAction(scope, { key: crypto.randomUUID(), request: { tripId: '7' }, jobId })
  vi.mocked(fetchBackendOptimizationJob).mockResolvedValue({ jobId, status: 'FAILED', failureCode, creditStatus: 'REFUNDED' })
  mount()
  expect(await screen.findByText(reason)).toBeInTheDocument()
  expect(screen.queryByText('Thất bại')).not.toBeInTheDocument()
  expect(runButton()).toBeEnabled()
})

test('a run that failed on an unreadable orientation tells the user to check "Hướng đặt" in the Package pool', async () => {
  saveOptimizationAction(scope, { key: crypto.randomUUID(), request: { tripId: '7' }, jobId })
  vi.mocked(fetchBackendOptimizationJob).mockResolvedValue({ jobId, status: 'FAILED', failureCode: 'PACKING_PROFILE_ORIENTATION_INVALID' })
  mount()
  expect(await screen.findByText(/kiểm tra ô "Hướng đặt" của các kiện trong chuyến/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Mở Kho kiện' })).toHaveAttribute('href', '/kien-hang')
  expect(screen.queryByRole('button', { name: 'Kiểm tra lại trạng thái' })).not.toBeInTheDocument()
})
