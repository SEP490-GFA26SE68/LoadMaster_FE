import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { getMockDb } from '@/lib/mock-db'
import { signedInAs } from '@/test/signed-in'
import { PricingPage } from './PricingPage'

/**
 * Bảng giá công khai. Seed: Basic (1.200.000 đ / 3.000 credit), Pro (3.500.000 / 10.000), Ultimate (7.900.000 / 30.000) đều đang bán và
 * mang cờ giá tạm; test đầu cho Basic ngừng bán (như Quản lý nền tảng làm ở màn Danh mục gói) nên bảng giá chỉ còn hai gói. Tên gói theo
 * hạng ở từ điển. Các test dùng chung kho của app nên chạy theo thứ tự.
 */
const SLOW = { timeout: 5000 }
/** Lớp riêng của biến thể `primary` của `Button` (nền gradient của nút chính). */
const PRIMARY = 'from-primary-fill-from'

function renderPricing() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/bang-gia']}>
            <PricingPage />
          </MemoryRouter>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

const valueOf = (card: HTMLElement, label: string) => within(card).getByText(label).nextElementSibling
const primaryCount = () => document.querySelectorAll(`.${PRIMARY}`).length

beforeEach(() => sessionStorage.clear())
afterEach(async () => {
  sessionStorage.clear()
  vi.restoreAllMocks()
  // Test đầu cho Basic ngừng bán: bán lại để các test sau có đủ ba gói
  const db = getMockDb()
  db.restoreSession('US-NT-01')
  await db.setSubscriptionPlanActive('PLAN-001', true)
  db.restoreSession(null)
})

test('only the plans on sale are listed, each saying what it buys: runs per month, price per run, tier and what sets it apart', async () => {
  const db = getMockDb()
  db.restoreSession('US-NT-01')
  await db.setSubscriptionPlanActive('PLAN-001', false)
  db.restoreSession(null)
  renderPricing()

  expect(screen.getByRole('heading', { level: 1, name: 'Bảng giá' })).toBeInTheDocument()
  expect(screen.getByRole('status', { name: 'Đang tải bảng giá' })).toBeInTheDocument()
  await screen.findByRole('heading', { level: 2, name: 'Gói Chuyên nghiệp' }, SLOW)
  // Trong nội dung chính: chân trang có tiêu đề cột của riêng nó
  expect(within(screen.getByRole('main')).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toStrictEqual([
    'Gói Chuyên nghiệp', 'Gói Toàn diện AI', 'Gói nào cũng có',
  ])

  const pro = screen.getByRole('group', { name: 'Gói Chuyên nghiệp' })
  // Tên tiếng Việt không nói hạng: nhãn hạng đứng cạnh
  expect(within(pro).getByText('Pro')).toBeInTheDocument()
  expect(within(pro).getByText('Giá trị tạm — chờ chốt')).toBeInTheDocument()
  expect(pro).toHaveTextContent(/≈ 5\.000\s*lần tối ưu 3D mỗi tháng/)
  expect(pro).toHaveTextContent(/3\.500\.000\s₫\s*\/ tháng/)
  expect(within(pro).getByText(/^≈ 700\s₫ mỗi lần tối ưu$/)).toBeInTheDocument()
  expect(valueOf(pro, 'Credit mỗi tháng')).toHaveTextContent('10.000')
  expect(valueOf(pro, 'Hạng thuật toán')).toHaveTextContent('Nâng cao')
  expect(within(pro).getByRole('heading', { level: 3, name: 'Điểm khác của gói' }).nextElementSibling)
    .toHaveTextContent(/^Thêm SA tìm cách xếp tốt hơn theo 3 hồ sơ A · B · C/)
  // Tên truy cập bắt đầu bằng đúng chữ hiện ra, tên gói chỉ cho trình đọc màn hình
  const contact = within(pro).getByRole('link', { name: 'Liên hệ tư vấn Gói Chuyên nghiệp' })
  expect(contact).toHaveAttribute('href', '/gioi-thieu?goi=PLAN-002&loai=bao-gia#lien-he')
  expect(contact).not.toHaveAttribute('aria-label')

  const ultimate = screen.getByRole('group', { name: 'Gói Toàn diện AI' })
  expect(valueOf(ultimate, 'Credit mỗi tháng')).toHaveTextContent('30.000')
  expect(valueOf(ultimate, 'Hạng thuật toán')).toHaveTextContent('AI (Lumo Ultimate)')
  expect(ultimate).toHaveTextContent(/≈ 15\.000\s*lần tối ưu 3D mỗi tháng/)
  // 7.900.000 ÷ 15.000 = 526,67 → 530
  expect(within(ultimate).getByText(/^≈ 530\s₫ mỗi lần tối ưu$/)).toBeInTheDocument()
  expect(ultimate).toHaveClass('plan-card-ai')
  expect(pro).not.toHaveClass('plan-card-ai')

  // Kho mẫu: bộ tối ưu mô phỏng chạy một hạng, ghi chú nói vậy; số trên thẻ có câu nguồn
  expect(screen.getByText('Bản demo hiện tối ưu ở hạng Tiêu chuẩn cho mọi gói.')).toBeInTheDocument()
  expect(screen.getByText('Số lần tối ưu và giá mỗi lần tính từ giá và credit tháng của gói, 2 credit một lần chạy.')).toBeInTheDocument()
  // Không lời hứa nào ngoài điều web viết, không nhãn "phổ biến" không có số liệu
  expect(document.body).not.toHaveTextContent(/24\/7|SLA|mock|Phổ biến nhất/)

  // Kho mẫu không đăng ký, không mua: khách không có lối vào màn gói của công ty
  expect(screen.queryByRole('link', { name: 'Quản lý gói của công ty' })).not.toBeInTheDocument()
  expect(screen.queryByText(/Đăng ký|Mua gói/)).not.toBeInTheDocument()
})

test('"every plan includes" lists what the app does for every plan, once', async () => {
  renderPricing()
  const block = await screen.findByRole('group', { name: 'Gói nào cũng có' }, SLOW)
  expect(within(block).getAllByRole('listitem').map((item) => item.textContent)).toStrictEqual([
    'Ba phương án A · B · C mỗi lần chạy tối ưu 3D, so sánh cạnh nhau',
    'Tối ưu tuyến giao hàng, không tốn credit',
    'Planner 3D: xem từng bước xếp, chỉnh tay và duyệt phương án',
    'Ghim kiện ở Planner 3D, chạy lại vẫn giữ nguyên chỗ các kiện đã ghim',
    'Màn kho và màn tài xế quét mã QR đối chiếu từng kiện',
  ])
})

test('the run slider marks the cheapest plan that covers it, and that card holds the one primary button', async () => {
  renderPricing()
  const basic = await screen.findByRole('group', { name: 'Gói Cơ bản' }, SLOW)
  const pro = screen.getByRole('group', { name: 'Gói Chuyên nghiệp' })
  const slider = screen.getByRole('slider', { name: 'Mỗi tháng công ty bạn chạy tối ưu 3D khoảng bao nhiêu lần?' })

  // 300 lần × 2 credit = 600 credit: Basic (3.000) đủ
  expect(screen.getByText('Rẻ nhất mà đủ dùng: Gói Cơ bản.')).toBeInTheDocument()
  expect(basic).toHaveTextContent('Rẻ nhất đủ dùng')
  expect(screen.getAllByText('Rẻ nhất đủ dùng')).toHaveLength(1)
  // Nút của thẻ đó là nút chính; nút ở dải trời lùi thành nút kính — đúng một nút chính
  expect(within(basic).getByRole('link', { name: 'Liên hệ tư vấn Gói Cơ bản' })).toHaveClass(PRIMARY)
  expect(within(pro).getByRole('link', { name: 'Liên hệ tư vấn Gói Chuyên nghiệp' })).not.toHaveClass(PRIMARY)
  expect(screen.getByRole('link', { name: 'Nhận tư vấn' })).toHaveClass('bg-sky-glass')
  expect(primaryCount()).toBe(1)

  // 2.000 lần × 2 = 4.000 credit: cần Pro
  fireEvent.change(slider, { target: { value: '8' } })
  expect(screen.getByText('Rẻ nhất mà đủ dùng: Gói Chuyên nghiệp.')).toBeInTheDocument()
  expect(pro).toHaveTextContent('Rẻ nhất đủ dùng')
  expect(basic).not.toHaveTextContent('Rẻ nhất đủ dùng')
  expect(within(pro).getByRole('link', { name: 'Liên hệ tư vấn Gói Chuyên nghiệp' })).toHaveClass(PRIMARY)
  expect(primaryCount()).toBe(1)
})

test('in English the plan names, tier names and figures follow the language', async () => {
  sessionStorage.setItem('loadmaster.ngon-ngu', 'en')
  renderPricing()
  await screen.findByRole('heading', { level: 2, name: 'Pro' }, SLOW)
  expect(screen.getByRole('group', { name: 'Basic' })).toBeInTheDocument()
  const ultimate = screen.getByRole('group', { name: 'Ultimate AI' })
  expect(valueOf(ultimate, 'Algorithm tier')).toHaveTextContent('AI (Lumo Ultimate)')
  expect(ultimate).toHaveTextContent(/≈ 15,000\s*3D optimizations per month/)
  // Tên tiếng Anh đã nói hạng: không lặp nhãn hạng cạnh tên
  expect(within(screen.getByRole('group', { name: 'Pro' })).getAllByText('Pro')).toHaveLength(1)
  expect(within(ultimate).queryByText('Ultimate')).not.toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'Every plan includes' })).toBeInTheDocument()
})

test('a plan whose price is settled carries no provisional tag', async () => {
  const plans = await getMockDb().listSubscriptionPlans()
  vi.spyOn(getMockDb(), 'listSubscriptionPlans').mockResolvedValueOnce(
    plans.map((plan) => (plan.id === 'PLAN-002' ? { ...plan, provisional: false } : plan)),
  )
  renderPricing()
  const pro = await screen.findByRole('group', { name: 'Gói Chuyên nghiệp' }, SLOW)
  expect(within(pro).queryByText('Giá trị tạm — chờ chốt')).not.toBeInTheDocument()
  expect(within(screen.getByRole('group', { name: 'Gói Toàn diện AI' })).getByText('Giá trị tạm — chờ chốt')).toBeInTheDocument()
})

test('an unlimited plan says so instead of a run count or a price per run', async () => {
  const plans = await getMockDb().listSubscriptionPlans()
  vi.spyOn(getMockDb(), 'listSubscriptionPlans').mockResolvedValueOnce(
    plans.map((plan) => (plan.tier === 'ULTIMATE' ? { ...plan, monthlyCredits: null } : plan)),
  )
  renderPricing()
  const ultimate = await screen.findByRole('group', { name: 'Gói Toàn diện AI' }, SLOW)
  expect(within(ultimate).getByText('Không giới hạn lần tối ưu')).toBeInTheDocument()
  expect(valueOf(ultimate, 'Credit mỗi tháng')).toHaveTextContent('Không giới hạn')
  expect(ultimate).not.toHaveTextContent(/mỗi lần tối ưu|≈/)
})

test('a failed load says so, offers to try again, and the header button stays the one primary', async () => {
  const user = userEvent.setup()
  vi.spyOn(getMockDb(), 'listSubscriptionPlans').mockRejectedValueOnce(new Error('mất mạng'))
  renderPricing()
  expect(await screen.findByText('Không tải được bảng giá.', {}, SLOW)).toBeInTheDocument()
  const cta = screen.getByRole('link', { name: 'Nhận tư vấn' })
  expect(cta).toHaveAttribute('href', '/gioi-thieu?loai=bao-gia#lien-he')
  expect(cta).toHaveClass(PRIMARY)
  expect(primaryCount()).toBe(1)
  await user.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByRole('group', { name: 'Gói Chuyên nghiệp' }, SLOW)).toBeInTheDocument()
})

test('with no plan on sale the page says so instead of showing an empty grid', async () => {
  vi.spyOn(getMockDb(), 'listSubscriptionPlans').mockResolvedValueOnce([])
  renderPricing()
  expect(await screen.findByText('Hiện chưa có gói nào đang bán.', {}, SLOW)).toBeInTheDocument()
  expect(screen.queryByRole('slider')).not.toBeInTheDocument()
  expect(screen.queryByRole('group', { name: /^Gói (Cơ bản|Chuyên nghiệp|Toàn diện AI)$/ })).not.toBeInTheDocument()
})

test('a signed-in company admin also gets a way to the company plan screen', async () => {
  signedInAs('companyAdmin')
  renderPricing()
  expect(await screen.findByRole('link', { name: 'Quản lý gói của công ty' }, SLOW)).toHaveAttribute('href', '/goi-cuoc')
})
