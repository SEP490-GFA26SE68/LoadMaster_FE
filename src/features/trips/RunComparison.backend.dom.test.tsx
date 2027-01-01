import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { connectApiAuth } from '@/lib/api-client'
import { I18nProvider } from '@/lib/i18n'
import { envelope, page, stubBackend } from '@/test/fake-backend'
import { SERVER_PLAN_METRICS, SERVER_UNFIT } from '@/test/server-plan-metrics'
import { PlanComparisonPage } from './PlanComparisonPage'

vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'keycloak', apiUrl: 'http://be.test', features: new Set(['trips']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'trips',
}))

/**
 * So sánh theo lần chạy bản máy chủ: một thẻ mỗi phương án theo tên (ảnh cách xếp từ chỗ xếp thật; không có xe thì không có ảnh, không
 * khung rỗng), lý do khi phương án thiếu kiện, một bảng chỉ số đặt các phương án cạnh nhau, thẻ lần chạy có thời gian tính và số kiện xếp
 * được. Không nút chính, không MOCK RESULT.
 */
const box = (id: number, x: string, stop: number) => ({
  id, packageId: 100 + id, packageCode: `PK-${id}`, posX: x, posY: '0', posZ: '0', packedLength: '100', packedWidth: '100', packedHeight: '100',
  stopSequence: stop, weightKg: '20',
})

const plan = (id: number, label: string, extra: object = {}) => ({
  id, tripId: 42, jobUuid: 'job-1', vehicleId: 7, objective: null, candidateLabel: label, algorithmName: 'EP_DBLF', computationMs: null,
  volumeUtilization: '0.6', weightUtilization: null, approved: false, approvedByName: null,
  placements: [box(1, '0', 1), box(2, '100', 2)], unplaced: [], ...extra,
})

const VEHICLE = {
  vehicleId: 7, vehicleName: 'Xe tải 1,5 tấn', licensePlate: '51C-123.45', innerLength: 400, innerWidth: 200, innerHeight: 200, maxPayloadKg: '1500',
  frontAxleX: '-100', rearAxleX: '300', emptyFrontAxleLoadKg: '1200', emptyRearAxleLoadKg: '900', frontAxleLimitKg: '2500', rearAxleLimitKg: '4000',
}

beforeEach(() => {
  connectApiAuth(() => Promise.resolve('token-1'))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function renderComparison() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <MemoryRouter initialEntries={['/chuyen/TRIP-42/so-sanh?lan-chay=job-1']}>
          <Routes><Route path="/chuyen/:tripId/so-sanh" element={<PlanComparisonPage />} /></Routes>
        </MemoryRouter>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

const waitForNotice = () => waitFor(() => {
  const notice = document.querySelector<HTMLElement>('[data-plan-unfit]')
  if (!notice) throw new Error('chưa có lý do thiếu kiện')
  return notice
})

const cardOf = (label: string) => document.querySelector<HTMLElement>(`[data-plan-card="${label}"]`)!

const METRICS = SERVER_PLAN_METRICS
const cell = (key: string, label: string) => document.querySelector<HTMLElement>(`[data-plan-metrics] [data-metric="${key}"] [data-plan="${label}"]`)!

test('thẻ theo tên phương án, ảnh từ chỗ xếp thật, bảng chỉ số cạnh nhau, thẻ lần chạy', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/job-1': { body: envelope({ jobId: 'job-1', status: 'COMPLETED', computationMs: 60_000, runAlgorithm: 'EP_DBLF_GA' }) },
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([
      plan(1, 'A', { planType: 'GON_NHAT', complete: true, planMetrics: METRICS, computationMs: 850 }),
      plan(2, 'B', { planType: 'GOM_DIEM_GIAO', complete: true, planMetrics: { ...METRICS, usedLengthCm: 480, usedLengthRatio: 0.8, stopOverlapCm: 0 } }),
      plan(3, 'C', { planType: 'VUNG_NHAT', complete: true, vehicleId: 9, planMetrics: { ...METRICS, usedLengthCm: 500, usedLengthRatio: 0.85 } }),
    ]) },
    'GET /api/vehicles/7/config': { body: envelope(VEHICLE) },
    'GET /api/vehicles/9/config': { status: 500, body: { success: false, message: 'boom' } },
  })
  renderComparison()

  // Ảnh của A dựng từ hai chỗ xếp thật; C đọc xe lỗi thì không có ảnh
  const image = await screen.findByRole('img', { name: 'Cách xếp của phương án A: 2 / 2 kiện trong thùng, nhìn từ phía cửa sau' })
  expect(cardOf('1')).toContainElement(image)
  expect(within(cardOf('3')).queryByRole('img')).not.toBeInTheDocument()

  // Thẻ theo tên phương án, kèm nhãn
  expect(within(cardOf('1')).getByRole('heading', { name: 'Phương án A: Gọn nhất' })).toBeInTheDocument()
  expect(within(cardOf('2')).getByRole('heading', { name: 'Phương án B: Gom theo điểm giao' })).toBeInTheDocument()
  expect(within(cardOf('3')).getByRole('heading', { name: 'Phương án C: Vững nhất' })).toBeInTheDocument()

  // Bảng chỉ số: đúng số máy chủ trả, số tốt nhất đánh dấu trung tính, bằng nhau thì không đánh dấu
  expect(cell('usedLength', 'A')).toHaveTextContent('459 cm · 74,0%')
  expect(cell('usedLength', 'B')).toHaveTextContent('480 cm · 80,0%')
  expect(cell('usedLength', 'A').dataset.best).toBe('')
  expect(cell('usedLength', 'B').dataset.best).toBeUndefined()
  expect(cell('stopOverlap', 'B').dataset.best).toBe('')
  expect(cell('minSupport', 'A').dataset.best).toBeUndefined()
  // Tải trục sau máy chủ không trả: chưa kiểm, không vẽ 0
  expect(document.querySelector('[data-metric="rearAxle"]')).toBeNull()
  expect(screen.getByRole('button', { name: 'Tham khảo: trọng tâm, tải trục' })).toHaveAttribute('aria-expanded', 'false')
  expect(document.querySelector('[data-restraint-note]')).toHaveTextContent(/0,3/)

  // Thời gian tính dễ đọc
  const runCard = document.querySelector<HTMLElement>('[data-run-card]')!
  expect(within(runCard).getByText('Cả 3 phương án xếp đủ 2 kiện')).toBeInTheDocument()
  // Thời gian tính của lần chạy và của từng phương án nằm trong phần gập, không lặp trên thẻ
  const detail = await within(runCard).findByText('60,0 giây')
  expect(detail).not.toBeVisible()
  await userEvent.click(within(runCard).getByRole('button', { name: 'Chi tiết lần chạy' }))
  expect(detail).toBeVisible()
  expect(within(runCard).getByText('850 ms')).toBeVisible()
  expect(within(cardOf('1')).queryByText('850 ms')).toBeNull()

  // Mỗi thẻ nói phương án đó hơn ở đâu, để chọn mà không phải dò bảng; phương án không hơn ở đâu thì nói vậy
  expect(within(cardOf('1')).getByRole('listitem')).toHaveTextContent('Dùng ít chiều dài thùng nhất')
  expect(within(cardOf('2')).getByRole('listitem')).toHaveTextContent('Hàng các điểm giao ít lẫn nhau nhất')
  expect(cardOf('3')).toHaveTextContent('Không hơn phương án khác ở chỉ số nào.')

  expect(screen.getAllByText('Mở trong Planner')).toHaveLength(3)
  expect(screen.getByRole('link', { name: 'Mở phương án B trong Planner' })).toHaveAttribute('href', '/chuyen/TRIP-42/phuong-an?revision=2')
  expect(screen.queryByText('MOCK RESULT')).not.toBeInTheDocument()
})

test('phương án đã chỉnh tay không có chỉ số: nói vì sao, không số nào được đánh dấu tốt nhất', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/job-1': { body: envelope({ jobId: 'job-1', status: 'COMPLETED' }) },
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([
      plan(1, 'A', { planType: 'GON_NHAT', complete: true, planMetrics: METRICS }),
      plan(2, 'B', { planType: 'VUNG_NHAT', complete: true, planMetrics: null, manuallyEdited: true }),
    ]) },
    'GET /api/vehicles/7/config': { body: envelope(VEHICLE) },
  })
  renderComparison()
  await waitFor(() => expect(cell('usedLength', 'A')).toHaveTextContent('459 cm · 74,0%'))
  // Ô trống có chữ cho trình đọc màn hình, chân bảng nói vì sao
  expect(cell('usedLength', 'B')).toHaveTextContent('—')
  expect(document.querySelector('[data-metrics-missing="B"]')).toHaveTextContent('Phương án đã chỉnh tay nên không có bảng chỉ số.')
  expect(document.querySelector('[data-best]')).toBeNull()
})

test('một phương án thiếu kiện: nói vì sao, kiện nào, chưa duyệt được', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/job-1': { body: envelope({ jobId: 'job-1', status: 'PARTIAL' }) },
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([
      plan(1, 'A', {
        planType: 'GON_NHAT', complete: false, planMetrics: METRICS, unfit: SERVER_UNFIT,
        unplaced: [{ packageId: 303, packageCode: 'PK-303', reason: 'CONSTRAINT_VIOLATED', violatedConstraints: ['PACKAGE_CANNOT_PASS_DOOR'] }],
      }),
    ]) },
    'GET /api/vehicles/7/config': { body: envelope(VEHICLE) },
  })
  renderComparison()
  const notice = await waitForNotice()
  expect(notice.dataset.planUnfit).toBe('CANNOT_FIT')
  expect(notice).toHaveTextContent('Xe này không chứa hết hàng của chuyến.')
  expect(notice).toHaveTextContent('1 kiện chưa xếp')
  // Số kiện chưa xếp nói một lần trên thẻ; luật "không duyệt được" nói một lần cho cả lần chạy
  expect(within(cardOf('1')).getAllByText(/1 kiện chưa xếp/)).toHaveLength(1)
  expect(notice).not.toHaveTextContent('không duyệt được')
  expect(document.querySelector('[data-run-card]')).toHaveTextContent('Xếp được 2 / 3 kiện')
  expect(document.querySelector('[data-run-card]')).toHaveTextContent('Phương án thiếu kiện vẫn xem được nhưng không duyệt được.')
  expect(notice).toHaveTextContent('PK-303')
  expect(cardOf('1').querySelector('[data-unplaced-reasons]')).toBeNull()
  // Một phương án: không có gì để so nên không đánh dấu "Tốt nhất"
  expect(document.querySelector('[data-best]')).toBeNull()
})

test('máy chủ cũ: không xe, không chỉ số, không job — nói không có chỉ số, không vẽ 0, không khung rỗng', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([
      plan(1, 'A', { vehicleId: null, objective: 'MAX_VOLUME', placements: [box(1, '0', 1)] }),
      plan(2, 'B', { vehicleId: null, placements: [{ ...box(1, '0', 1), stopSequence: null }] }),
    ]) },
  })
  renderComparison()
  await screen.findByRole('heading', { level: 2, name: 'Phương án A' })
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  expect(document.querySelector('[data-plan-metrics] [data-metric]')).toBeNull()
  expect(document.querySelector('[data-metrics-missing="A"]')).toHaveTextContent('Phương án này chưa có bảng chỉ số')
  // Thẻ lần chạy vẫn có số kiện xếp được của chính các phương án
  expect(within(document.querySelector<HTMLElement>('[data-run-card]')!).getByText('Cả 2 phương án xếp đủ 1 kiện')).toBeInTheDocument()
})

test('phương án chưa xếp hết: nêu ràng buộc cụ thể, kể cả khi thùng còn chỗ', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/job-1': { body: envelope({ jobId: 'job-1', status: 'PARTIAL' }) },
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([
      plan(1, 'A', {
        volumeUtilization: '0.146',
        weightUtilization: '0.118',
        placements: [box(1, '0', 1)],
        unplaced: [
          { packageId: 201, packageCode: 'PK-201', reason: 'CONSTRAINT_VIOLATED', violatedConstraints: ['WEIGHT_LIMIT_EXCEEDED'] },
          { packageId: 202, packageCode: 'PK-202', reason: 'CONSTRAINT_VIOLATED', violatedConstraints: ['WEIGHT_LIMIT_EXCEEDED'] },
          { packageId: 203, packageCode: 'PK-203', reason: 'CONSTRAINT_VIOLATED', violatedConstraints: ['PACKAGE_CANNOT_PASS_DOOR'] },
        ],
      }),
    ]) },
    'GET /api/vehicles/7/config': { body: envelope(VEHICLE) },
  })
  renderComparison()
  await screen.findByRole('heading', { name: /Phương án A/ })
  const reasons = cardOf('1').querySelector<HTMLElement>('[data-unplaced-reasons]')!
  expect(reasons).toHaveTextContent('Vì sao chưa xếp hết')
  expect(reasons).toHaveTextContent(/Thùng còn chỗ/)
  expect(reasons).toHaveTextContent(/14,6% thể tích/)
  expect(reasons).toHaveTextContent(/11,8% tải trọng/)
  expect(reasons).toHaveTextContent('2 kiện — Tổng khối lượng hàng vượt tải trọng tối đa của xe.')
  expect(reasons).toHaveTextContent(/1 kiện — Kiện không lọt cửa thùng/)
})

test('xe của chuyến khi phương án không ghi xe: ảnh vẫn có', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([plan(1, 'A', { vehicleId: null })]) },
    'GET /api/trips': { body: envelope(page([{ id: 42, tripCode: 'TRIP-42' }])) },
    'GET /api/trips/42/vehicle-config': { body: envelope(VEHICLE) },
  })
  renderComparison()
  expect(await screen.findByRole('img', { name: /^Cách xếp của phương án A/ })).toBeInTheDocument()
})

test('lần chạy "Không có lời giải": lý do có thể theo kiểm sức chở hiện tại của chuyến, cạnh "Kiện xếp được 0 / n"', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/job-1': { body: envelope({ jobId: 'job-1', status: 'NO_SOLUTION' }) },
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([plan(1, 'A', { placements: [], unplaced: [{ packageId: 101, packageCode: 'PK-1' }] })]) },
    'GET /api/trips': { body: { success: true, data: [{ id: 42, tripCode: 'TRIP-42' }], page: 0, size: 100, totalElements: 1, totalPages: 1, last: true } },
    'GET /api/trips/42/capacity-check': { body: envelope({
      vehicleName: 'Xe tải 1,5 tấn', vehicleVolumeM3: 16, vehiclePayloadKg: 1500, cargoVolumeM3: 20.5, cargoWeightKg: 900,
      issues: [{ code: 'CARGO_VOLUME_EXCEEDS', severity: 'WARNING' }],
    }) },
  })
  renderComparison()
  expect(await screen.findByText('Lý do có thể (theo dữ liệu hiện tại của chuyến):')).toBeInTheDocument()
  expect(screen.getByText('Tổng hàng chiếm 20,5 m³, lớn hơn thùng xe (16,0 m³).')).toBeInTheDocument()
})

test('phương án là cách xếp kế tiếp mang nhãn và một câu nói vì sao; phương án khác thì không', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/job-1': { body: envelope({ jobId: 'job-1', status: 'COMPLETED' }) },
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([
      plan(1, 'A', { planType: 'GON_NHAT', complete: true, planMetrics: METRICS }),
      plan(2, 'B', { planType: 'GOM_DIEM_GIAO', complete: true, planMetrics: METRICS, alternative: true }),
      plan(3, 'C', { planType: 'VUNG_NHAT', complete: true, planMetrics: METRICS, alternative: null }),
    ]) },
    'GET /api/vehicles/7/config': { body: envelope(VEHICLE) },
  })
  renderComparison()

  expect(await screen.findByText('Cách xếp kế tiếp')).toBeInTheDocument()
  expect(within(cardOf('2')).getByText('Cách xếp kế tiếp')).toBeInTheDocument()
  expect(within(cardOf('2')).getByText('Cách tốt nhất theo tiêu chí này trùng với một phương án khác, nên đây là cách tốt kế tiếp.')).toBeInTheDocument()
  expect(within(cardOf('1')).queryByText('Cách xếp kế tiếp')).not.toBeInTheDocument()
  expect(within(cardOf('3')).queryByText('Cách xếp kế tiếp')).not.toBeInTheDocument()
})

test('phương án lỗi thời: một câu trên các thẻ nói phải tối ưu lại', async () => {
  stubBackend({
    'GET /api/trips/optimization-jobs/job-1': { body: envelope({ jobId: 'job-1', status: 'COMPLETED' }) },
    'GET /api/trips/optimization-jobs/job-1/plans': { body: envelope([
      plan(1, 'A', { planType: 'GON_NHAT', stale: true }), plan(2, 'B', { planType: 'GOM_DIEM_GIAO', stale: true }),
    ]) },
    'GET /api/vehicles/7/config': { body: envelope(VEHICLE) },
  })
  renderComparison()
  expect(await screen.findByText('Phương án đã lỗi thời: tối ưu lại rồi mới duyệt được.')).toBeInTheDocument()
})
