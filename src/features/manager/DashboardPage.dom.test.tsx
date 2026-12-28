import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { DashboardPage } from './DashboardPage'

/**
 * Seam kiểm thử là kho dùng chung (`@/lib/mock-db`, seed neo 14/09/2026) → `dashboard-api.ts` → hook → màn: không giả lập module
 * nào, nên mọi số trên màn truy về kho (LM-090, D-48). Đồng hồ chỉ giả `Date` để "hôm nay" của kỳ trùng ngày neo của seed.
 *
 * Số kỳ vọng đếm từ `seed-trips.ts`: 15 chuyến, ngày chạy từ −27 tới +2 quanh ngày neo; hoàn thành TRIP-001, 002, 003, 005,
 * 006, 007, 008 (−27 … −3); hôm nay xe 003, 006, 007 đang chạy, 008 bảo dưỡng, trên 8 xe.
 */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-09-14T03:00:00.000Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

/** Kho có độ trễ giả 300 ms mỗi lượt; chạy song song cả bộ thì chờ lâu hơn mức 1 giây mặc định. */
const SLOW = { timeout: 5000 }

/** Query của URL hiện tại, để khẳng định kỳ nằm trên URL. */
function SearchProbe() {
  return <p data-testid="search">{useLocation().search}</p>
}

const search = () => screen.getByTestId('search').textContent

function renderDashboard(role: Role, url = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  signedInAs(role)
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <I18nProvider>
          <MemoryRouter initialEntries={[url]}>
            <DashboardPage />
            <SearchProbe />
          </MemoryRouter>
        </I18nProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

/** Ô KPI là một nhóm có nhãn, nên đọc đúng số của ô đó chứ không bắt nhầm số trùng ở bảng bên dưới. */
async function kpi(label: string) {
  return within(await screen.findByRole('group', { name: label }, SLOW))
}

test('kỳ mặc định 30 ngày: KPI theo kỳ lấy từ kho, mỗi ô nói nguồn', async () => {
  renderDashboard('companyManager')

  const trips = await kpi('Chuyến hoàn thành')
  // 30 ngày tới 14/09: 12 chuyến (−27 … 0), trong đó 7 hoàn thành
  expect(trips.getByText('7')).toBeInTheDocument()
  expect(trips.getByText('/ 12 chuyến')).toBeInTheDocument()
  expect(trips.getByText('Theo ngày chạy, tổng gồm chuyến huỷ')).toBeInTheDocument()
  expect((await kpi('Xe đang phục vụ chuyến')).getByText('/ 8 xe')).toBeInTheDocument()
  expect((await kpi('Xe đang phục vụ chuyến')).getByText('3')).toBeInTheDocument()
  // Tỷ lệ lấp đầy từ kết quả mock mang nhãn MOCK RESULT
  const fill = await kpi('Lấp đầy trung bình')
  expect(fill.getByText('MOCK RESULT')).toBeInTheDocument()
  expect(fill.getByText(/^\d{1,3},\d%$/)).toBeInTheDocument()
  expect(screen.getByText('16/08/2026 – 14/09/2026')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '30 ngày' })).toHaveAttribute('aria-pressed', 'true')
})

test('đang tải: khung chờ năm ô số và bốn thẻ, thay cho một dòng chữ', async () => {
  const { container } = renderDashboard('companyManager')
  expect(screen.getByRole('status')).toHaveTextContent('Đang tải số liệu…')
  expect(container.querySelectorAll('[data-skeleton="kpi"]')).toHaveLength(5)
  expect(container.querySelectorAll('[data-skeleton="chart"]')).toHaveLength(4)

  await kpi('Chuyến hoàn thành')
  expect(container.querySelectorAll('[data-skeleton="kpi"]')).toHaveLength(0)
})

test('đổi kỳ: KPI tính lại ngay và kỳ nằm trên URL', async () => {
  const user = userEvent.setup()
  renderDashboard('companyManager')
  await kpi('Chuyến hoàn thành')

  await user.click(screen.getByRole('button', { name: '7 ngày' }))
  // 08/09 → 14/09: TRIP-008 (−3, hoàn thành), 009, 010, 011 và chuyến chính (hôm nay)
  expect((await kpi('Chuyến hoàn thành')).getByText('/ 5 chuyến')).toBeInTheDocument()
  expect((await kpi('Chuyến hoàn thành')).getByText('1')).toBeInTheDocument()
  expect(search()).toBe('?ky=7-ngay')
  expect(screen.getByText('08/09/2026 – 14/09/2026')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Tháng này' }))
  // Tháng 9: từ TRIP-006 (04/09) tới TRIP-014 (16/09) — 10 chuyến, hoàn thành 006, 007, 008
  expect((await kpi('Chuyến hoàn thành')).getByText('/ 10 chuyến')).toBeInTheDocument()
  expect(search()).toBe('?ky=thang-nay')

  await user.click(screen.getByRole('button', { name: 'Tuỳ chọn' }))
  // Tuỳ chọn bắt đầu từ khoảng ngày đang xem
  expect(search()).toBe('?ky=tuy-chon&tu=2026-09-01&den=2026-09-30')
  expect(screen.getByLabelText('Từ ngày')).toHaveValue('01/09/2026')
})

test('kỳ không có chuyến: KPI bằng 0 hoặc "—", trạng thái rỗng thay biểu đồ và bảng', async () => {
  renderDashboard('companyManager', '/?ky=tuy-chon&tu=2026-07-01&den=2026-07-31')

  expect((await kpi('Chuyến hoàn thành')).getByText('/ 0 chuyến')).toBeInTheDocument()
  expect((await kpi('Lấp đầy trung bình')).getByText('—')).toBeInTheDocument()
  expect(screen.getByText('Không có chuyến nào trong kỳ')).toBeInTheDocument()
  expect(screen.queryByRole('figure')).not.toBeInTheDocument()
  expect(screen.queryByText('Chuyến trong kỳ')).not.toBeInTheDocument()
})

test('kỳ không có chuyến: không có gì để xuất nên nút mờ kèm lý do; quản lý không được mời tạo chuyến, có lối về 30 ngày', async () => {
  const user = userEvent.setup()
  renderDashboard('companyManager', '/?ky=tuy-chon&tu=2026-07-01&den=2026-07-31')

  expect(await screen.findByText('Kỳ này không có chuyến nào chạy.', undefined, SLOW)).toBeInTheDocument()
  expect(screen.queryByText(/tạo chuyến/)).not.toBeInTheDocument()
  const exportButton = screen.getByRole('button', { name: 'Xuất báo cáo' })
  expect(exportButton).toBeDisabled()
  expect(exportButton).toHaveAccessibleDescription('Kỳ này không có chuyến để xuất báo cáo.')

  await user.click(screen.getByRole('button', { name: 'Xem 30 ngày gần đây' }))
  // Kỳ mặc định không ghi lên URL
  expect(search()).toBe('')
  expect((await kpi('Chuyến hoàn thành')).getByText('/ 12 chuyến')).toBeInTheDocument()
})

test('kỳ không có chuyến: điều phối viên được mời tạo chuyến', async () => {
  renderDashboard('dispatcher', '/?ky=tuy-chon&tu=2026-07-01&den=2026-07-31')
  expect(await screen.findByText('Kỳ này không có chuyến nào chạy. Chọn kỳ khác hoặc tạo chuyến mới.', undefined, SLOW)).toBeInTheDocument()
})

test('bảng chuyến: chuyến đã huỷ không có nút mở phương án; có lối xem tất cả chuyến', async () => {
  renderDashboard('companyManager')
  const cancelled = within(await screen.findByRole('row', { name: /TRIP-004/ }, SLOW))
  expect(cancelled.getByText('Đã huỷ')).toBeInTheDocument()
  expect(cancelled.queryByRole('link', { name: /Mở phương án/ })).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Xem tất cả chuyến' })).toHaveAttribute('href', '/chuyen')
})

test('ba biểu đồ có bảng số cho trình đọc màn hình; bảng chuyến dẫn tới chi tiết và Planner', async () => {
  renderDashboard('companyManager')

  const status = await screen.findByRole('table', { name: 'Bảng số của biểu đồ Chuyến theo trạng thái' }, SLOW)
  // Sáu trạng thái của backend (FE-0-05), chỉ trạng thái có chuyến trong kỳ: chuyến chính đã lập kế hoạch; 011 kho đang xếp, 010 xếp
  // xong; 009 đang vận chuyển; 7 đã giao; TRIP-004 huỷ — trên 12 chuyến
  expect(within(status).getAllByRole('row').slice(1).map((row) => [...row.children].map((cell) => cell.textContent))).toStrictEqual([
    ['Đã lập kế hoạch', '1', '8,3%'],
    ['Đang xếp hàng', '2', '16,7%'],
    ['Đang vận chuyển', '1', '8,3%'],
    ['Đã giao', '7', '58,3%'],
    ['Đã huỷ', '1', '8,3%'],
  ])
  expect(screen.getByRole('figure', { name: 'Chuyến theo trạng thái' })).toHaveTextContent('12 chuyến')
  expect(screen.getByRole('figure', { name: 'Lấp đầy theo ngày' })).toBeInTheDocument()
  expect(screen.getByRole('table', { name: 'Bảng số của biểu đồ Khối lượng đã giao theo xe' })).toBeInTheDocument()
  expect(screen.getByRole('table', { name: 'Bảng số của biểu đồ Lấp đầy theo ngày' })).toBeInTheDocument()

  expect(screen.getByRole('link', { name: 'Tuyến Q.7 – Thủ Dầu Một – Dĩ An – Biên Hoà TRIP-2026-0914' }))
    .toHaveAttribute('href', '/chuyen/TRIP-2026-0914')
  expect(screen.getByRole('link', { name: 'Mở phương án của Tuyến Q.7 – Thủ Dầu Một – Dĩ An – Biên Hoà' }))
    .toHaveAttribute('href', '/chuyen/TRIP-2026-0914/phuong-an?revision=REV-002')
  // Cột Kiện (V2): 132 kiện của chuyến mẫu
  expect(screen.getByRole('columnheader', { name: 'Kiện' })).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /TRIP-2026-0914/ })).toHaveTextContent('132')
  // Cột Trạng thái: chip và dòng phụ như danh sách chuyến (FE-0-05)
  expect(screen.getByRole('row', { name: /TRIP-2026-0914/ })).toHaveTextContent('Đã lập kế hoạchĐã duyệt')
  expect(screen.getByRole('row', { name: /TRIP-011/ })).toHaveTextContent('Đang xếp hàngĐang xếp 110 / 280')
  expect(screen.getByRole('row', { name: /TRIP-010/ })).toHaveTextContent('Đang xếp hàngXếp xong — chờ xuất phát')
})

test('thẻ đội xe: bốn trạng thái như màn Đội xe, không theo kỳ, có lối sang Đội xe', async () => {
  const user = userEvent.setup()
  renderDashboard('companyManager')

  const card = within(await screen.findByRole('region', { name: 'Trạng thái đội xe' }, SLOW))
  // Số xe đang phục vụ chỉ nói một lần trong thẻ (dòng trạng thái); đầu thẻ là tổng đội xe
  expect(card.getByText('8 xe, lúc này')).toBeInTheDocument()
  expect(card.getAllByText(/đang phục vụ/i)).toHaveLength(1)
  // Hôm nay: 003, 006, 007 đang chạy; 008 bảo dưỡng; bốn xe còn lại sẵn sàng
  expect(card.getAllByRole('listitem').map((item) => item.textContent)).toStrictEqual([
    '4Sẵn sàng', '3Đang phục vụ chuyến', '1Bảo dưỡng', '0Ngừng sử dụng',
  ])
  expect(card.getByRole('link', { name: 'Xem đội xe' })).toHaveAttribute('href', '/doi-xe')

  // Đổi kỳ không đổi số của đội xe
  await user.click(screen.getByRole('button', { name: '7 ngày' }))
  expect((await kpi('Chuyến hoàn thành')).getByText('/ 5 chuyến')).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'Trạng thái đội xe' })).getAllByRole('listitem').map((item) => item.textContent))
    .toStrictEqual(['4Sẵn sàng', '3Đang phục vụ chuyến', '1Bảo dưỡng', '0Ngừng sử dụng'])
})

test('kỳ không có chuyến vẫn hiện thẻ đội xe', async () => {
  renderDashboard('companyManager', '/?ky=tuy-chon&tu=2026-07-01&den=2026-07-31')
  expect(await screen.findByRole('region', { name: 'Trạng thái đội xe' }, SLOW)).toHaveTextContent('8 xe, lúc này')
})

test('một nút primary theo quyền: quản lý xuất báo cáo; điều phối tạo chuyến', async () => {
  renderDashboard('companyManager')
  const exportButton = await screen.findByRole('button', { name: 'Xuất báo cáo' }, SLOW)
  expect(exportButton).toHaveClass('text-on-primary')
  expect(screen.queryByRole('link', { name: 'Tạo chuyến' })).not.toBeInTheDocument()
})

test('điều phối viên không có quyền xuất báo cáo: chỉ còn "Tạo chuyến"', async () => {
  renderDashboard('dispatcher')
  await kpi('Chuyến hoàn thành')
  expect(screen.getByRole('link', { name: 'Tạo chuyến' })).toHaveAttribute('href', '/chuyen/moi')
  expect(screen.queryByRole('button', { name: 'Xuất báo cáo' })).not.toBeInTheDocument()
})
