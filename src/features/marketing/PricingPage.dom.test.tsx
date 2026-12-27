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
 * Bảng giá công khai — mỗi gói là một thùng xe. Seed: Basic (1.200.000 đ / 3.000 credit), Pro (3.500.000 / 10.000), Ultimate (7.900.000 / 30.000) đều đang bán và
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

/** Số kiện vẽ trong thùng xe (và tràn ra ngoài) của một thẻ: hình đi theo đúng số trong chữ. */
const boxesIn = (card: HTMLElement) => card.querySelectorAll('.plan-box').length
/** Dòng "Hạng thuật toán · …" của ô hạng thuật toán. */
const tierOf = (card: HTMLElement, label = 'Hạng thuật toán') => within(card).getByText(label, { exact: false }).closest('h3')?.textContent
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
  // Giá tạm nói bằng một câu dưới lưới, không nhãn lặp trên từng thẻ
  expect(screen.queryByText('Giá trị tạm — chờ chốt')).not.toBeInTheDocument()
  expect(screen.getByText('Giá và credit của Gói Chuyên nghiệp và Gói Toàn diện AI là giá trị tạm, chờ chốt.')).toBeInTheDocument()
  expect(pro).toHaveTextContent(/≈ 5\.000\s*lần tối ưu 3D mỗi tháng/)
  expect(pro).toHaveTextContent(/3\.500\.000\s₫\s*\/ tháng/)
  expect(within(pro).getByText(/^≈ 700\s₫ mỗi lần tối ưu$/)).toBeInTheDocument()
  expect(pro).toHaveTextContent('10.000 credit / tháng')
  expect(tierOf(pro)).toBe('Hạng thuật toán · Nâng cao')
  expect(within(pro).getByRole('heading', { level: 3, name: 'Hạng thuật toán · Nâng cao' }).nextElementSibling)
    .toHaveTextContent('Thêm SA tìm cách xếp tốt hơn cho từng phương án A · B · C.')
  // Mặc định 1.000 lần × 2 credit = 2.000 credit: 20 % của 10.000 — thùng 54 ô có 11 kiện (làm tròn lên)
  expect(within(pro).getByText('Dùng 20% credit')).toBeInTheDocument()
  expect(boxesIn(pro)).toBe(11)
  // Hình chỉ minh hoạ: trình đọc màn hình không thấy
  expect(pro.querySelector('.plan-truck')).toHaveAttribute('aria-hidden', 'true')
  // Tên truy cập bắt đầu bằng đúng chữ hiện ra, tên gói chỉ cho trình đọc màn hình
  const contact = within(pro).getByRole('link', { name: 'Liên hệ tư vấn Gói Chuyên nghiệp' })
  expect(contact).toHaveAttribute('href', '/gioi-thieu?goi=PLAN-002&loai=bao-gia#lien-he')
  expect(contact).not.toHaveAttribute('aria-label')

  const ultimate = screen.getByRole('group', { name: 'Gói Toàn diện AI' })
  expect(ultimate).toHaveTextContent('30.000 credit / tháng')
  expect(tierOf(ultimate)).toBe('Hạng thuật toán · AI (Lumo Ultimate)')
  expect(within(ultimate).getByText('Dùng 7% credit')).toBeInTheDocument()
  // Nhãn hạng ba cấp: Chuyên nghiệp gradient cyan → azure, Toàn diện AI gradient AI
  expect(within(pro).getByText('Pro')).toHaveClass('tier-badge-pro')
  expect(within(ultimate).getByText('Ultimate')).toHaveClass('tier-badge-ai')
  expect(ultimate).toHaveTextContent(/≈ 15\.000\s*lần tối ưu 3D mỗi tháng/)
  // 7.900.000 ÷ 15.000 = 526,67 → 530
  expect(within(ultimate).getByText(/^≈ 530\s₫ mỗi lần tối ưu$/)).toBeInTheDocument()
  expect(ultimate).toHaveClass('plan-card-ai', 'plan-card-dark')
  expect(pro).not.toHaveClass('plan-card-ai')
  // jsdom không có IntersectionObserver: viền không xoay
  expect(ultimate).not.toHaveAttribute('data-in-view')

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
  // Có khung riêng, tách khỏi ghi chú bên dưới
  expect(block).toHaveClass('rounded-lg', 'border', 'shadow-card')
  expect(within(block).getAllByRole('listitem').map((item) => item.textContent)).toStrictEqual([
    'Tối đa ba phương án mỗi lần chạy tối ưu 3D, kèm bảng chỉ số để so sánh',
    'Tối ưu tuyến giao hàng, không tốn credit',
    'Planner 3D: xem từng bước xếp, chỉnh tay và duyệt phương án',
    'Ghim kiện ở Planner 3D, chạy lại vẫn giữ nguyên chỗ các kiện đã ghim',
    'Màn kho và màn tài xế quét mã QR đối chiếu từng kiện',
  ])
})

test('the run slider fills each plan’s truck and marks the cheapest plan that covers it — worded by its tier — whose card holds the one primary button', async () => {
  renderPricing()
  const basic = await screen.findByRole('group', { name: 'Gói Cơ bản' }, SLOW)
  const pro = screen.getByRole('group', { name: 'Gói Chuyên nghiệp' })
  const ultimate = screen.getByRole('group', { name: 'Gói Toàn diện AI' })
  const slider = screen.getByRole('slider', { name: 'Bạn chạy tối ưu bao nhiêu lần mỗi tháng?' })

  // Đứng sẵn ở 1.000 lần × 2 credit = 2.000 credit: Basic (3.000) đủ, dùng 67 %
  expect(slider).toHaveAttribute('aria-valuetext', '1.000 lần mỗi tháng')
  expect(screen.getByText('1.000 × 2 credit = 2.000 credit mỗi tháng')).toBeInTheDocument()
  expect(screen.getByText('Rẻ nhất mà đủ dùng: Gói Cơ bản.')).toBeInTheDocument()
  expect(within(basic).getByText('Dùng 67% credit')).toBeInTheDocument()
  expect(boxesIn(basic)).toBe(36)
  expect(basic).toHaveTextContent('Rẻ nhất đủ dùng')
  expect(screen.getAllByText('Rẻ nhất đủ dùng')).toHaveLength(1)
  // Nút của thẻ đó là nút chính; nút ở dải trời lùi thành nút kính — đúng một nút chính
  expect(within(basic).getByRole('link', { name: 'Liên hệ tư vấn Gói Cơ bản' })).toHaveClass(PRIMARY)
  expect(within(pro).getByRole('link', { name: 'Liên hệ tư vấn Gói Chuyên nghiệp' })).not.toHaveClass(PRIMARY)
  expect(screen.getByRole('link', { name: 'Nhận tư vấn' })).toHaveClass('bg-sky-glass')
  expect(primaryCount()).toBe(1)

  // 2.000 lần × 2 = 4.000 credit: Basic không đủ — thùng đầy và kiện tràn ra, chữ nói cần bao nhiêu; cần Pro (chữ của hạng Pro)
  fireEvent.change(slider, { target: { value: '8' } })
  expect(screen.getByText('Phù hợp nhu cầu của bạn: Gói Chuyên nghiệp.')).toBeInTheDocument()
  expect(within(basic).getByText('Không đủ — cần 4.000 credit')).toBeInTheDocument()
  expect(boxesIn(basic)).toBe(54 + 2)
  expect(within(pro).getByText('Dùng 40% credit')).toBeInTheDocument()
  expect(pro).toHaveTextContent('Phù hợp nhu cầu')
  expect(basic).not.toHaveTextContent('Rẻ nhất đủ dùng')
  expect(within(pro).getByRole('link', { name: 'Liên hệ tư vấn Gói Chuyên nghiệp' })).toHaveClass(PRIMARY)
  expect(primaryCount()).toBe(1)

  // 10.000 lần × 2 = 20.000 credit: chỉ Ultimate đủ — chữ của hạng Ultimate
  fireEvent.change(slider, { target: { value: '14' } })
  expect(screen.getByText('Tối đa hiệu năng: Gói Toàn diện AI.')).toBeInTheDocument()
  expect(ultimate).toHaveTextContent('Tối đa hiệu năng')
  expect(pro).not.toHaveTextContent('Phù hợp nhu cầu')
  expect(screen.queryByText('Rẻ nhất đủ dùng')).not.toBeInTheDocument()
})

test('in English the plan names, tier names and figures follow the language', async () => {
  sessionStorage.setItem('loadmaster.ngon-ngu', 'en')
  renderPricing()
  await screen.findByRole('heading', { level: 2, name: 'Pro' }, SLOW)
  expect(screen.getByRole('group', { name: 'Basic' })).toBeInTheDocument()
  const ultimate = screen.getByRole('group', { name: 'Ultimate AI' })
  expect(tierOf(ultimate, 'Algorithm tier')).toBe('Algorithm tier · AI (Lumo Ultimate)')
  expect(ultimate).toHaveTextContent(/≈ 15,000\s*3D optimizations per month/)
  expect(within(ultimate).getByText('Uses 7% of credits')).toBeInTheDocument()
  expect(screen.getByRole('slider', { name: 'How many optimization runs do you do a month?' })).toBeInTheDocument()
  // Tên tiếng Anh đã nói hạng: chip nói hạng thuật toán ngắn thay vì lặp tên
  const pro = screen.getByRole('group', { name: 'Pro' })
  expect(within(pro).getAllByText('Pro')).toHaveLength(1)
  expect(within(pro).getByText('Advanced', { selector: '.tier-badge-pro' })).toBeInTheDocument()
  expect(within(ultimate).getByText('AI', { selector: '.tier-badge-ai' })).toBeInTheDocument()
  // Gói gợi ý ở 1.000 lần là Basic: chữ của hạng Basic
  expect(screen.getByText('Cheapest plan that covers it: Basic.')).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'Basic' })).toHaveTextContent('Cheapest that covers it')
  fireEvent.change(screen.getByRole('slider'), { target: { value: '8' } })
  expect(screen.getByText('Fits your needs: Pro.')).toBeInTheDocument()
  expect(pro).toHaveTextContent('Fits your needs')
  fireEvent.change(screen.getByRole('slider'), { target: { value: '14' } })
  expect(screen.getByText('Maximum performance: Ultimate AI.')).toBeInTheDocument()
  expect(ultimate).toHaveTextContent('Maximum performance')
  expect(screen.getByRole('group', { name: 'Every plan includes' })).toBeInTheDocument()
})

test('a plan whose price is settled is left out of the provisional sentence', async () => {
  const plans = await getMockDb().listSubscriptionPlans()
  vi.spyOn(getMockDb(), 'listSubscriptionPlans').mockResolvedValueOnce(
    plans.map((plan) => (plan.id === 'PLAN-002' ? { ...plan, provisional: false } : plan)),
  )
  renderPricing()
  expect(await screen.findByText('Giá và credit của Gói Cơ bản và Gói Toàn diện AI là giá trị tạm, chờ chốt.', {}, SLOW)).toBeInTheDocument()
})

test('an unlimited plan says so instead of a run count or a price per run', async () => {
  const plans = await getMockDb().listSubscriptionPlans()
  vi.spyOn(getMockDb(), 'listSubscriptionPlans').mockResolvedValueOnce(
    plans.map((plan) => (plan.tier === 'ULTIMATE' ? { ...plan, monthlyCredits: null } : plan)),
  )
  renderPricing()
  const ultimate = await screen.findByRole('group', { name: 'Gói Toàn diện AI' }, SLOW)
  expect(within(ultimate).getByText('Không giới hạn lần tối ưu')).toBeInTheDocument()
  // Thùng xe không có tỷ lệ: rỗng, chữ nói không giới hạn
  expect(within(ultimate).getByText('Không giới hạn credit')).toBeInTheDocument()
  expect(boxesIn(ultimate)).toBe(0)
  expect(ultimate).not.toHaveTextContent(/mỗi lần tối ưu|≈|credit \/ tháng/)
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
