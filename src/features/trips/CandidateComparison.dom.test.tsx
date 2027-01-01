import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

test('the run of the seed trip: one answer on top, cards A, B, C with what each does best, one table of metrics, the deadlines once', async () => {
  const container = renderRun(TRIP, 'RUN-002')
  const a = await candidate('Phương án A — Gọn nhất')
  const b = await candidate('Phương án B — Gom theo điểm giao')
  const c = await candidate('Phương án C — Vững nhất')

  // Dải trời nói số phương án; không mã lần chạy, mã bản lưu hay seed nào nằm ngoài phần gập
  const hero = screen.getByRole('heading', { level: 1, name: 'So sánh phương án' }).closest('header') as HTMLElement
  expect(await within(hero).findByText('3 phương án của một lần chạy', {}, SLOW)).toBeInTheDocument()
  expect(container.textContent).not.toMatch(/RUN-\d|REV-\d|random seed|0 ms/i)

  // Dải lần chạy: câu trả lời, ai chạy lúc nào; thuật toán và thiết lập nằm trong "Chi tiết lần chạy"
  const run = within(screen.getByRole('region', { name: 'Kết quả lần chạy' }))
  expect(run.getByRole('heading', { name: 'Cả 3 phương án xếp đủ 132 kiện' })).toBeInTheDocument()
  expect(run.getByText('08:30 14/09/2026 · Nguyễn Thanh Tùng')).toBeInTheDocument()
  const details = container.querySelector<HTMLElement>('[data-run-details]')
  expect(details).not.toBeVisible()
  await userEvent.click(run.getByRole('button', { name: 'Chi tiết lần chạy' }))
  expect(details).toBeVisible()
  const detail = (name: string) => details?.querySelector(`[data-run-row="${name}"] dd`)?.textContent
  expect(['algorithm', 'lifo', 'lowCenter', 'timeLimit', 'seed'].map(detail)).toStrictEqual(['EP + DBLF (mock)', 'Bật', 'Tắt', '30 giây', '20260914'])

  // Mức hạn các điểm giao: một lần cho mọi phương án, sau phần so sánh
  const deadlines = within(screen.getByRole('region', { name: 'Mức hạn các điểm giao' }))
  expect(deadlines.getByText('MOCK RESULT')).toBeInTheDocument()
  const stops = deadlines.getAllByRole('listitem')
  expect(stops).toHaveLength(4)
  expect(stops[0]).toHaveTextContent(/^1Điểm 1 · .+Dự kiến đến \d{2}:\d{2} 14\/09Không có hạn$/)

  // Mỗi thẻ: MOCK RESULT, ảnh thu nhỏ SVG mang tên phương án, và phương án hơn ở đâu
  for (const [card, label] of [[a, 'A'], [b, 'B'], [c, 'C']] as const) {
    expect(card.getByText('MOCK RESULT')).toBeInTheDocument()
    expect(card.getByRole('img', { name: `Sơ đồ xếp hàng của Phương án ${label}: 132 / 132 kiện đã xếp` })).toBeInTheDocument()
  }
  expect(b.getByText('Hàng các điểm giao ít lẫn nhau nhất')).toBeInTheDocument()
  expect(c.getByText('Hàng nặng nằm thấp nhất')).toBeInTheDocument()
  expect(a.queryByText('Hàng nặng nằm thấp nhất')).toBeNull()

  // Bảng chỉ số: ba phương án cạnh nhau, số tính từ chính chỗ xếp; tốt nhất đánh dấu trung tính, bằng nhau thì không
  const row = (key: string) => ['A', 'B', 'C'].map((label) => metric(key, label))
  expect(row('usedLength').map(({ value, best }) => [/^\d{3} cm/.exec(value ?? '')?.[0], best])).toStrictEqual([['670 cm', true], ['690 cm', false], ['670 cm', true]])
  expect(row('stopOverlap')).toStrictEqual([{ value: '160 cm', best: false }, { value: '0 cmTốt nhất', best: true }, { value: '160 cm', best: false }])
  expect(row('weightHeight').map(({ best }) => best)).toStrictEqual([false, false, true])
  expect(row('packed').map(({ value, best }) => [value, best])).toStrictEqual([['132 / 132', false], ['132 / 132', false], ['132 / 132', false]])
  expect(row('frontAxle').map(({ value }) => value)).toStrictEqual(['4.887,04 kg', '4.621,97 kg', '4.868,26 kg'])
  expect(row('rearAxle').map(({ value }) => value)).toStrictEqual(['6.656,96 kg', '6.922,03 kg', '6.675,74 kg'])

  const marks = screen.getAllByText('Tốt nhất')
  expect(marks.every((mark) => !/green|red|success|danger/.test(mark.className))).toBe(true)

  // Mỗi thẻ một nút phụ mở đúng phương án đó; thẻ đã duyệt có nhãn và lối tới bản đã duyệt. Màn không có nút primary
  expect(a.getByRole('link', { name: 'Mở phương án A trong Planner' })).toHaveAttribute('href', `/chuyen/${TRIP}/phuong-an?revision=REV-001-A`)
  expect(b.getByRole('link', { name: 'Mở phương án B trong Planner' })).toHaveAttribute('href', `/chuyen/${TRIP}/phuong-an?revision=REV-001`)
  expect(c.getByRole('link', { name: 'Mở phương án C trong Planner' })).toHaveAttribute('href', `/chuyen/${TRIP}/phuong-an?revision=REV-001-C`)
  expect(b.getByText('Đã duyệt')).toBeInTheDocument()
  expect(b.getByRole('link', { name: 'Mở bản đã duyệt' })).toHaveAttribute('href', `/chuyen/${TRIP}/phuong-an?revision=REV-002`)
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
  // Banner nói một lần cho cả lần chạy; thẻ không lặp lại
  expect(a.queryByText('Lỗi thời')).toBeNull()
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
