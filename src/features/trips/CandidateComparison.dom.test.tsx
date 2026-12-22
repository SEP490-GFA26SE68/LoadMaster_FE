import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { getMockDb } from '@/lib/mock-db'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { PlanComparisonPage } from './PlanComparisonPage'

/**
 * Seam: kho dùng chung → `plan-compare-api.ts` → hook → màn So sánh phương án với `?lan-chay=` (FE-5b-06). Số của bảng chỉ số là số
 * của từng revision seed (ngày neo 14/09/2026), cùng số với `candidate-comparison.test.ts`.
 */
const TRIP = 'TRIP-2026-0914'
const SLOW = { timeout: 8000 }

function renderRun(tripId: string, runId: string, role: Role = 'dispatcher') {
  signedInAs(role)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { container } = render(
    <I18nProvider>
      <AuthProvider>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={[`/chuyen/${tripId}/so-sanh?lan-chay=${runId}`]}>
            <Routes><Route path="/chuyen/:tripId/so-sanh" element={<PlanComparisonPage />} /></Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </AuthProvider>
    </I18nProvider>,
  )
  return container
}

const candidate = async (name: string) => within(await screen.findByRole('region', { name }, SLOW))
/** Một ô của bảng chỉ số: chữ, và ô đó có mang dấu "tốt nhất" không. */
function metric(key: string, label: string) {
  const cell = document.querySelector<HTMLElement>(`[data-plan-metrics] [data-metric="${key}"] [data-plan="${label}"]`)
  return { value: cell?.textContent, best: cell?.hasAttribute('data-best') }
}

test('the run of the seed trip: deadlines once on top, then cards A, B, C and one table of metrics with a neutral mark on the best value', async () => {
  const container = renderRun(TRIP, 'RUN-002')
  const a = await candidate('Phương án A — Gọn nhất')
  const b = await candidate('Phương án B — Gom theo điểm giao')
  const c = await candidate('Phương án C — Vững nhất')

  // Dải trời: lần chạy và số phương án ứng viên
  const hero = screen.getByRole('heading', { level: 1, name: 'So sánh phương án' }).closest('header') as HTMLElement
  expect(await within(hero).findByText('Lần chạy RUN-002 · 3 phương án ứng viên', {}, SLOW)).toBeInTheDocument()

  // Thẻ đầu: lần chạy, người chạy, tên thuật toán đã chạy và thiết lập chung; rồi mức hạn các điểm — một lần cho mọi phương án
  const run = within(screen.getByRole('region', { name: 'Lần chạy RUN-002' }))
  expect(run.getByText('08:30 14/09/2026 · Nguyễn Thanh Tùng')).toBeInTheDocument()
  expect(run.getByText('EP + DBLF (mock) · random seed 20260914 · LIFO bật · trọng tâm thấp tắt · giới hạn 30 giây')).toBeInTheDocument()
  const deadlines = within(run.getByRole('region', { name: 'Mức hạn các điểm giao' }))
  expect(deadlines.getByText('MOCK RESULT')).toBeInTheDocument()
  const stops = deadlines.getAllByRole('listitem')
  expect(stops).toHaveLength(4)
  expect(stops[0]).toHaveTextContent(/^1Điểm 1 · .+Dự kiến đến \d{2}:\d{2} 14\/09Không có hạn$/)
  expect(screen.getAllByRole('region', { name: 'Mức hạn các điểm giao' })).toHaveLength(1)

  // Mỗi thẻ: MOCK RESULT, mã revision, ảnh thu nhỏ SVG, thời gian chạy
  for (const [card, id] of [[a, 'REV-001-A'], [b, 'REV-001'], [c, 'REV-001-C']] as const) {
    expect(card.getByText('MOCK RESULT')).toBeInTheDocument()
    expect(card.getByText(id)).toBeInTheDocument()
    expect(card.getByRole('img', { name: `Sơ đồ xếp hàng của ${id}: 132 / 132 kiện đã xếp` })).toBeInTheDocument()
    expect(card.getByText('Thời gian chạy').parentElement).toHaveTextContent('0 ms')
  }

  // Bảng chỉ số: ba phương án cạnh nhau, số tính từ chính chỗ xếp; tốt nhất đánh dấu trung tính, bằng nhau thì không
  const row = (key: string) => ['A', 'B', 'C'].map((label) => metric(key, label))
  expect(row('usedLength').map(({ value, best }) => [value?.startsWith('590 cm') || value?.startsWith('610 cm') || value?.startsWith('720 cm'), best])).toStrictEqual([[true, true], [true, false], [true, false]])
  expect(row('stopOverlap')).toStrictEqual([{ value: '160 cm', best: false }, { value: '0 cmTốt nhất', best: true }, { value: '40 cm', best: false }])
  expect(row('weightHeight').map(({ best }) => best)).toStrictEqual([false, false, true])
  expect(row('packed').map(({ value, best }) => [value, best])).toStrictEqual([['132 / 132', false], ['132 / 132', false], ['132 / 132', false]])
  expect(row('frontAxle').map(({ value }) => value)).toStrictEqual(['5.326,12 kg', '5.004,04 kg', '4.496,5 kg'])
  expect(row('rearAxle').map(({ value }) => value)).toStrictEqual(['6.217,88 kg', '6.539,96 kg', '7.047,5 kg'])

  const marks = screen.getAllByText('Tốt nhất')
  expect(marks.every((mark) => !/green|red|success|danger/.test(mark.className))).toBe(true)

  // Mỗi thẻ một nút phụ mở đúng phương án đó; thẻ đã duyệt có nhãn và lối tới bản đã duyệt. Màn không có nút primary
  expect(a.getByRole('link', { name: 'Mở phương án A trong Planner' })).toHaveAttribute('href', `/chuyen/${TRIP}/phuong-an?revision=REV-001-A`)
  expect(b.getByRole('link', { name: 'Mở phương án B trong Planner' })).toHaveAttribute('href', `/chuyen/${TRIP}/phuong-an?revision=REV-001`)
  expect(c.getByRole('link', { name: 'Mở phương án C trong Planner' })).toHaveAttribute('href', `/chuyen/${TRIP}/phuong-an?revision=REV-001-C`)
  expect(b.getByText('Đã duyệt')).toBeInTheDocument()
  expect(b.getByRole('link', { name: 'Mở bản đã duyệt REV-002' })).toHaveAttribute('href', `/chuyen/${TRIP}/phuong-an?revision=REV-002`)
  expect([a.queryByText('Đã duyệt'), c.queryByText('Đã duyệt')]).toStrictEqual([null, null])
  expect(container.querySelectorAll('a.text-on-primary, button.text-on-primary')).toHaveLength(0)
  expect(screen.getByRole('link', { name: 'Mọi phương án đã lưu' })).toHaveAttribute('href', `/chuyen/${TRIP}/so-sanh`)
  expect(screen.getByRole('link', { name: 'Chạy tối ưu lại' })).toHaveAttribute('href', `/chuyen/${TRIP}/toi-uu`)
})

test('a truck without axles says the axle loads are not checked; stale plans are flagged; the manager gets no way to run again', async () => {
  // TRIP-013: "Truck 6m" của Spec không khai trục, và chuyến đã sửa kiện sau khi duyệt; lần chạy có hai phương án
  const [run] = await getMockDb().listOptimizationRuns('TRIP-013')
  renderRun('TRIP-013', run?.id ?? '', 'companyManager')
  const a = await candidate('Phương án A — Gọn nhất')
  expect(screen.getAllByRole('region', { name: /^Phương án / })).toHaveLength(2)
  expect(document.querySelector('[data-axle-not-checked]')).toHaveTextContent('Chưa kiểm tải trục')
  expect(a.getByText('Lỗi thời')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Kết quả đã lỗi thời: chuyến đã đổi xe, kiện hoặc thứ tự điểm giao sau lần chạy này.')
  expect(screen.queryByRole('link', { name: 'Chạy tối ưu lại' })).toBeNull()
})

test('an unknown run, or a run that produced no plan, says so and leads back to the saved plans', async () => {
  renderRun(TRIP, 'RUN-404')
  expect(await screen.findByText('Không tìm thấy lần chạy', {}, SLOW)).toBeInTheDocument()
  expect(screen.getByText('Chuyến này không có lần chạy RUN-404, hoặc lần chạy đó không ra phương án nào.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Mọi phương án đã lưu' })).toHaveAttribute('href', `/chuyen/${TRIP}/so-sanh`)
  expect(screen.queryByRole('region', { name: /^Phương án / })).toBeNull()
})
