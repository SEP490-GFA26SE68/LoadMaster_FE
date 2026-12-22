import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import { installFakeIntersectionObserver, type FakeIntersectionObserverControl } from '@/test/intersection-observer'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { RevealProvider } from '../reveal'
import { LandingTry } from './LandingTry'
import { TRY_BUILD, TRY_STEP_STARTS, TRY_THINK_MS, tryBuildTimeline } from './try-build'

/**
 * "Thử với hàng của bạn" (AGENTS mục 1): jsdom không có Web Worker nên bộ tối ưu mô phỏng chạy trên luồng gọi, kết quả về ngay. Form mở với
 * xe 3,5 tấn (520 × 200 × 200 cm) và hai loại thùng cho hai điểm giao (84 + 20 = 104 kiện, 1.860 kg), nên lần chạy đầu xếp hết
 * 100 / 100 ở cả ba phương án và có đủ hàng dỡ-xếp lại, chú giải màu điểm giao. Phần có hai tab: "Xếp thử xe của bạn" (mở sẵn) và "Tải trục".
 */
window.matchMedia ??= (query: string) => ({
  matches: false, media: query, onchange: null,
  addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
})

let io: FakeIntersectionObserverControl | undefined
let media: MatchMediaControl | undefined

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  io?.restore()
  media?.restore()
  io = undefined
  media = undefined
  sessionStorage.clear()
  window.history.replaceState(null, '', '/')
})

/** `motion`: bọc trong `RevealProvider` như trang giới thiệu (cần IntersectionObserver giả) để thẻ phương án "dựng" lại kết quả. */
function renderTry(lang: 'vi' | 'en' = 'vi', { motion = false }: { motion?: boolean } = {}) {
  if (lang === 'en') window.history.replaceState(null, '', '/?lang=en')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <I18nProvider>
          {motion ? <RevealProvider><LandingTry /></RevealProvider> : <LandingTry />}
        </I18nProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return within(screen.getByRole('region', { name: lang === 'en' ? 'Try it with your cargo' : 'Thử với hàng của bạn' }))
}

type Section = ReturnType<typeof renderTry>

function field(section: Section, group: string, name: string) {
  return within(section.getByRole('group', { name: group })).getByRole('textbox', { name })
}

async function retype(user: ReturnType<typeof userEvent.setup>, input: HTMLElement, text: string) {
  await user.clear(input)
  await user.type(input, text)
}

test('the visitor runs the optimiser in the browser and gets three plans side by side, without a MOCK RESULT tag', async () => {
  const user = userEvent.setup()
  const section = renderTry()
  const runButton = section.getByRole('button', { name: 'Tính ba phương án' })
  // Nút phụ: nút chính duy nhất của trang ở phần mở đầu
  expect(runButton.className).not.toMatch(/from-primary-fill/)
  expect(section.getByText('Bấm “Tính ba phương án” để xem kết quả với số đang nhập.')).toBeInTheDocument()
  // Kho mẫu: không có ô "Mô tả hàng bằng lời" (chỉ có khi trợ lý AI chạy trên máy chủ)
  expect(section.queryByRole('textbox', { name: 'Mô tả hàng bằng lời' })).not.toBeInTheDocument()
  expect(section.queryByRole('button', { name: 'Điền giúp tôi' })).not.toBeInTheDocument()

  await user.click(runButton)

  expect(await section.findByText('Đã tính xong 3 phương án cho 104 kiện.')).toBeInTheDocument()
  const plans = ['A', 'B', 'C'].map((label) => within(section.getByRole('group', { name: `Phương án ${label}` })))
  expect(plans.map((plan) => plan.getByRole('heading', { level: 4 }).textContent)).toEqual([
    'APhương án A:Gọn nhất',
    'BPhương án B:Gom theo điểm giao',
    'CPhương án C:Vững nhất',
  ])
  for (const plan of plans) {
    // Số "xếp được" chỉ hiện một lần trên thẻ (hàng số), không lặp lại bằng chữ nhỏ đè trên hình
    expect(plan.getByText('104 / 104')).toBeInTheDocument()
    expect(plan.getByRole('img', { name: /: 104 \/ 104 kiện đã xếp$/ })).toBeInTheDocument()
    // Mỗi phương án tốt nhất ở đúng chỉ số của mục tiêu nó: mỗi thẻ một nhãn xám "Tốt nhất"
    expect(plan.getByText('Tốt nhất')).toBeInTheDocument()
  }
  // Hai điểm giao: có hàng chồng lấn, phương án gom theo điểm giao không chồng lấn đoạn nào
  expect(plans.map((plan) => plan.getByText('Chồng lấn điểm giao').nextElementSibling?.textContent)).toEqual(['80 cm', '0 cmTốt nhất', '80 cm'])
  expect(plans.map((plan) => plan.getByText('Chiều dài dùng').nextElementSibling?.textContent)).toEqual(['400 cm · 76,9%Tốt nhất', '460 cm · 88,5%', '480 cm · 92,3%'])
  expect(section.queryByText('MOCK RESULT')).not.toBeInTheDocument()
  expect(section.getByText(/Số do bộ tối ưu mô phỏng của LoadMaster chạy trên trình duyệt của bạn tính/)).toBeInTheDocument()
  expect(section.getByText(/không hỏi trục xe nên không kiểm tải trục/)).toBeInTheDocument()
  // Chú giải màu của hai điểm giao; câu "một điểm giao" không có
  expect(section.getByText('Màu kiện theo điểm giao')).toBeInTheDocument()
  for (const stop of ['Điểm 1', 'Điểm 2']) expect(section.getByText(stop, { selector: 'li' })).toBeInTheDocument()
  expect(section.queryByText(/Mọi kiện cùng một điểm giao/)).not.toBeInTheDocument()
  // Kho mẫu: khách không tự đăng ký được, lối đi tiếp là form liên hệ
  // Chữ hiện ra là "Nhận tư vấn"; đuôi "cho hàng của bạn" chỉ cho trình đọc màn hình (khối mở đầu cũng có nút "Nhận tư vấn")
  expect(section.getByRole('link', { name: 'Nhận tư vấn cho hàng của bạn' })).toHaveAttribute('href', expect.stringContaining('#lien-he'))
  expect(section.queryByRole('link', { name: /^Đăng ký trải nghiệm/ })).not.toBeInTheDocument()

  // Đổi số sau khi tính: kết quả cũ được nói rõ là cũ
  await retype(user, field(section, 'Thùng xe', 'Dài (cm)'), '600')
  expect(section.getByText(/Số trong form đã đổi sau lần tính này/)).toBeInTheDocument()
})

/**
 * Chuyển động bật (cổng của trang đã mở), đồng hồ giả: pha "đang tính" 3 giây đi theo `advance`. Chỉ giả hẹn giờ và `Date` — bộ tối ưu mô
 * phỏng đo thời gian chạy bằng `performance.now`, giả luôn nó thì vòng lặp có giới hạn thời gian không bao giờ dừng.
 */
function renderWithMotion() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] })
  media = installMatchMedia({})
  io = installFakeIntersectionObserver()
  const section = renderTry('vi', { motion: true })
  io.triggerAll()
  const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
  return { section, advance }
}

/**
 * Bấm "Tính ba phương án" bằng `fireEvent`: `userEvent` và `findBy…` của Testing Library chờ một `setTimeout(0)` mà chúng chỉ tự đẩy với
 * đồng hồ giả của Jest — với đồng hồ giả của Vitest chúng treo. Validate của form là bất đồng bộ: `advance` đẩy tiếp.
 */
function run(section: Section) {
  act(() => {
    fireEvent.click(section.getByRole('button', { name: 'Tính ba phương án' }))
  })
}

/** Trạng thái từng bước của danh sách "Các bước của lần tính", theo thứ tự. */
function stepStates(section: Section): (string | null)[] {
  return within(section.getByRole('list', { name: 'Các bước của lần tính' })).getAllByRole('listitem').map((item) => item.getAttribute('data-state'))
}

test('with motion on, the run takes three seconds and the results column walks through the optimiser steps before the plans appear', async () => {
  const { section, advance } = renderWithMotion()

  run(section)
  await advance(50)

  // Bước đầu: đọc thùng xe và kiện; chưa có số nào dù bộ tối ưu đã xong
  const steps = within(section.getByRole('list', { name: 'Các bước của lần tính' })).getAllByRole('listitem')
  expect(steps.map((item) => item.textContent?.replace(/:.*$/, ''))).toEqual([
    'Đọc thùng xe và 104 kiện',
    'Xếp phương án A — Gọn nhất',
    'Xếp phương án B — Gom theo điểm giao',
    'Xếp phương án C — Vững nhất',
    'So sánh các phương án',
  ])
  expect(stepStates(section)).toEqual(['current', 'pending', 'pending', 'pending', 'pending'])
  expect(section.getByText('Đang tính ba phương án.')).toBeInTheDocument()
  expect(section.queryByRole('group', { name: 'Phương án A' })).not.toBeInTheDocument()

  // Đang xếp phương án B: thẻ A đã xong, thẻ B có viền đang làm
  await advance(TRY_STEP_STARTS[2]! - 50)
  expect(stepStates(section)).toEqual(['done', 'done', 'current', 'pending', 'pending'])
  const placeholders = [...section.getByText('Các phương án của lần chạy').closest('[data-try-state]')!.querySelectorAll('[data-stage]')]
  expect(placeholders.map((card) => card.getAttribute('data-stage'))).toEqual(['done', 'current', 'pending'])

  // Bước cuối: so sánh
  await advance(TRY_STEP_STARTS[4]! - TRY_STEP_STARTS[2]!)
  expect(stepStates(section)).toEqual(['done', 'done', 'done', 'done', 'current'])
  expect(section.queryByText(/^Đã tính xong/)).not.toBeInTheDocument()

  // Hết 3 giây: ba phương án hiện, danh sách bước biến mất
  await advance(TRY_THINK_MS - TRY_STEP_STARTS[4]! + 50)
  expect(section.getByText('Đã tính xong 3 phương án cho 104 kiện.')).toBeInTheDocument()
  expect(section.getByRole('group', { name: 'Phương án A' })).toBeInTheDocument()
  expect(section.queryByRole('list', { name: 'Các bước của lần tính' })).not.toBeInTheDocument()
})

test('pressing the run button again during the three seconds starts over from the first step', async () => {
  const { section, advance } = renderWithMotion()

  run(section)
  await advance(TRY_STEP_STARTS[3]! + 50)
  expect(stepStates(section)[3]).toBe('current')

  run(section)
  await advance(50)
  expect(stepStates(section)).toEqual(['current', 'pending', 'pending', 'pending', 'pending'])
  // Lần cũ bị huỷ: không báo lỗi, chỉ lần mới về sau 3 giây tính từ lần bấm sau
  await advance(TRY_THINK_MS)
  expect(section.getByText('Đã tính xong 3 phương án cho 104 kiện.')).toBeInTheDocument()
  expect(section.queryByRole('alert')).not.toBeInTheDocument()
})

/** Mốc rơi (ms) của từng mặt kiện trong hình của một thẻ, theo thứ tự vẽ. */
function dropTimes(card: HTMLElement): number[] {
  return [...card.querySelectorAll<SVGPolygonElement>('polygon.try-drop')].map((face) => Number.parseInt(face.style.getPropertyValue('--drop-at'), 10))
}

test('with motion on, the three plans build up one after another: cartons drop in loading order, figures roll to the real number, "Tốt nhất" comes last', async () => {
  const { section, advance } = renderWithMotion()

  run(section)
  await advance(TRY_THINK_MS + 50)

  // Số có đủ ngay khi thẻ hiện: vùng status đọc "đã tính xong" không chờ nhịp dựng
  expect(section.getByText('Đã tính xong 3 phương án cho 104 kiện.')).toBeInTheDocument()
  const cards = ['A', 'B', 'C'].map((label) => section.getByRole('group', { name: `Phương án ${label}` }))
  for (const [index, card] of cards.entries()) {
    const timeline = tryBuildTimeline(index, cards.length)
    // 104 kiện, ba mặt mỗi kiện; vỏ thùng không rơi. Thẻ sau bắt đầu trễ hơn thẻ trước, kiện cuối rơi sau kiện đầu đúng một quãng
    const drops = dropTimes(card)
    expect(drops).toHaveLength(312)
    expect(Math.min(...drops)).toBe(timeline.startMs)
    expect(Math.max(...drops)).toBe(timeline.startMs + TRY_BUILD.fillMs)
    expect(card.querySelectorAll('polygon:not(.try-drop)').length).toBeGreaterThan(0)
    // Hình vẫn có tên truy cập với số cuối
    expect(within(card).getByRole('img', { name: /: 104 \/ 104 kiện đã xếp$/ })).toBeInTheDocument()
    // Số lăn: trình đọc màn hình chỉ nhận số cuối, dải số lăn ẩn khỏi cây truy cập
    const placed = within(card).getByText('104 / 104')
    expect(placed).toHaveClass('sr-only')
    expect(placed.nextElementSibling).toHaveAttribute('aria-hidden', 'true')
    // Vạch mảnh dưới hình chạy theo quãng kiện rơi
    const bar = card.querySelector<HTMLElement>('.try-build-bar')
    expect(bar).toHaveAttribute('aria-hidden', 'true')
    expect(bar?.style.getPropertyValue('--build-at')).toBe(`${timeline.startMs}ms`)
  }
  // Thẻ B dựng sau thẻ A, thẻ C sau thẻ B
  expect(Math.min(...dropTimes(cards[1]!))).toBeGreaterThan(Math.min(...dropTimes(cards[0]!)))
  expect(Math.min(...dropTimes(cards[2]!))).toBeGreaterThan(Math.min(...dropTimes(cards[1]!)))
  // "Tốt nhất" bật lên cùng lúc ở mọi thẻ, sau khi số của thẻ cuối đã lăn xong
  const bests = section.getAllByText('Tốt nhất')
  expect(bests.length).toBeGreaterThan(0)
  const bestAt = tryBuildTimeline(2, 3).bestAt
  expect(bestAt).toBeGreaterThan(tryBuildTimeline(2, 3).figureAt(3))
  for (const best of bests) {
    expect(best).toHaveClass('try-pop')
    expect(best.style.getPropertyValue('--pop-at')).toBe(`${bestAt}ms`)
  }
})

test('when the visitor asks for reduced motion the plans appear finished at once: nothing drops, rolls or pops', async () => {
  media = installMatchMedia({ '(prefers-reduced-motion: reduce)': true })
  io = installFakeIntersectionObserver()
  const user = userEvent.setup()
  const section = renderTry('vi', { motion: true })

  await user.click(section.getByRole('button', { name: 'Tính ba phương án' }))

  expect(await section.findByText('Đã tính xong 3 phương án cho 104 kiện.')).toBeInTheDocument()
  const card = section.getByRole('group', { name: 'Phương án A' })
  expect(card.querySelectorAll('.try-drop, .try-build-bar, .try-pop, .reveal-odo')).toHaveLength(0)
  expect(within(card).getByText('104 / 104')).not.toHaveClass('sr-only')
})

/** Bỏ loại kiện 2: còn 84 thùng 60 × 40 × 40 cm, 15 kg, một điểm giao. */
async function keepFirstCartonType(user: ReturnType<typeof userEvent.setup>, section: Section) {
  await user.click(section.getByRole('button', { name: 'Bỏ loại kiện 2' }))
}

test('with one carton type left there is one stop: no overlap row, no legend, and the notes say why', async () => {
  const user = userEvent.setup()
  const section = renderTry()
  // Bỏ một loại kiện: con trỏ về nút "Thêm loại kiện"
  await user.click(section.getByRole('button', { name: 'Bỏ loại kiện 2' }))
  expect(section.queryByRole('group', { name: 'Loại kiện 2' })).not.toBeInTheDocument()
  expect(section.getByRole('button', { name: 'Thêm loại kiện' })).toHaveFocus()
  // Loại cuối cùng không có nút bỏ
  expect(section.queryByRole('button', { name: /^Bỏ loại kiện/ })).not.toBeInTheDocument()

  await user.click(section.getByRole('button', { name: 'Tính ba phương án' }))

  expect(await section.findByText('Đã tính xong 2 phương án cho 84 kiện.')).toBeInTheDocument()
  expect(section.queryByText('Chồng lấn điểm giao')).not.toBeInTheDocument()
  expect(section.queryByText('Màu kiện theo điểm giao')).not.toBeInTheDocument()
  expect(section.getByText(/Mọi kiện cùng một điểm giao nên không có chồng lấn/)).toBeInTheDocument()
  // Gom theo điểm giao chọn trùng cách xếp: hai thẻ, và màn nói vì sao không có thẻ thứ ba
  expect(section.getAllByRole('heading', { level: 4 })).toHaveLength(2)
  expect(section.getByText(/Lần chạy này ra 2 phương án/)).toBeInTheDocument()
})

test('a fourth carton type takes the focus and is the last one: the add button goes away until a type is removed', async () => {
  const user = userEvent.setup()
  const section = renderTry()
  // Form mở với hai loại: thêm hai lần là đủ bốn
  await user.click(section.getByRole('button', { name: 'Thêm loại kiện' }))
  expect(field(section, 'Loại kiện 3', 'Dài (cm)')).toHaveFocus()
  await user.click(section.getByRole('button', { name: 'Thêm loại kiện' }))
  expect(field(section, 'Loại kiện 4', 'Dài (cm)')).toHaveFocus()
  expect(section.queryByRole('button', { name: 'Thêm loại kiện' })).not.toBeInTheDocument()

  await user.click(section.getByRole('button', { name: 'Bỏ loại kiện 4' }))
  expect(section.queryByRole('group', { name: 'Loại kiện 4' })).not.toBeInTheDocument()
  expect(section.getByRole('button', { name: 'Thêm loại kiện' })).toHaveFocus()
})

test('cartons the truck cannot take are listed per carton type with the translated reason', async () => {
  const user = userEvent.setup()
  const section = renderTry()
  await keepFirstCartonType(user, section)
  await retype(user, field(section, 'Thùng xe', 'Tải trọng (kg)'), '300')
  await user.click(section.getByRole('button', { name: 'Tính ba phương án' }))

  // 300 kg cho 84 thùng 15 kg: 20 thùng lên xe, 64 thùng ở lại
  expect(await section.findByText(/^Đã tính xong \d phương án cho 84 kiện\.$/)).toBeInTheDocument()
  for (const card of section.getAllByRole('group', { name: /^Phương án [ABC]$/ })) {
    expect(within(card).getByText('20 / 84')).toBeInTheDocument()
    expect(within(card).getByText('Loại kiện 1: 64 kiện — Vượt tải trọng tối đa của xe')).toBeInTheDocument()
  }
})

test('a carton bigger than the body cross-section reads as too tall or wide, not as a door that is too small', async () => {
  const user = userEvent.setup()
  const section = renderTry()
  // Lòng thùng mặc định 200 × 200 cm: thùng 250 cm mọi chiều không vào được hướng nào
  for (const name of ['Dài (cm)', 'Rộng (cm)', 'Cao (cm)']) await retype(user, field(section, 'Loại kiện 2', name), '250')
  await user.click(section.getByRole('button', { name: 'Tính ba phương án' }))

  expect(await section.findByText(/^Đã tính xong \d phương án cho 104 kiện\.$/)).toBeInTheDocument()
  const plan = within(section.getByRole('group', { name: 'Phương án A' }))
  expect(plan.getByText('Loại kiện 2: 20 kiện — Cao hoặc rộng hơn lòng thùng')).toBeInTheDocument()
  expect(plan.queryByText(/lọt cửa/)).not.toBeInTheDocument()
})

test('a wrong field blocks the run and says why, in the field', async () => {
  const user = userEvent.setup()
  const section = renderTry()
  const width = field(section, 'Thùng xe', 'Rộng (cm)')
  await retype(user, width, '400')
  await user.click(section.getByRole('button', { name: 'Tính ba phương án' }))

  expect(await section.findByText('Từ 100 đến 260')).toBeInTheDocument()
  expect(width).toHaveAttribute('aria-invalid', 'true')
  // Không chạy: cột kết quả vẫn ở trạng thái chờ
  expect(section.getByText('Bấm “Tính ba phương án” để xem kết quả với số đang nhập.')).toBeInTheDocument()
  expect(section.queryByRole('group', { name: 'Phương án A' })).not.toBeInTheDocument()
})

test('the trial loads at most 1,000 cartons in total: the cap shows on the quantity of the last carton type', async () => {
  const user = userEvent.setup()
  const section = renderTry()
  // 600 + 401 = 1.001
  await retype(user, field(section, 'Loại kiện 1', 'Số kiện'), '600')
  const last = field(section, 'Loại kiện 2', 'Số kiện')
  await retype(user, last, '401')
  expect(section.getByText('Tổng 1.001 / 1.000 kiện')).toBeInTheDocument()
  await user.click(section.getByRole('button', { name: 'Tính ba phương án' }))

  expect(await section.findByText('Bản thử xếp tối đa 1.000 kiện mỗi lần')).toBeInTheDocument()
  expect(last).toHaveAttribute('aria-invalid', 'true')
  expect(section.queryByRole('group', { name: 'Phương án A' })).not.toBeInTheDocument()

  // Sửa tổng ở loại kiện khác: lỗi ở loại cuối tự hết, không chờ lần bấm kế tiếp
  await retype(user, field(section, 'Loại kiện 1', 'Số kiện'), '500')
  expect(section.getByText('Tổng 901 / 1.000 kiện')).toBeInTheDocument()
  await waitFor(() => expect(last).not.toHaveAttribute('aria-invalid', 'true'))
  expect(section.queryByText('Bản thử xếp tối đa 1.000 kiện mỗi lần')).not.toBeInTheDocument()
})

test('in English the section, figures and numbers follow the selected language', async () => {
  const user = userEvent.setup()
  const section = renderTry('en')
  await user.click(await section.findByRole('button', { name: 'Work out three plans' }))

  expect(await section.findByText('3 plans ready for 104 cartons.')).toBeInTheDocument()
  const plan = within(section.getByRole('group', { name: 'Plan A' }))
  // 400 / 520 cm
  expect(plan.getByText('Length used').nextElementSibling).toHaveTextContent('400 cm · 76.9%')
  expect(section.queryByText('MOCK RESULT')).not.toBeInTheDocument()
})

test('"How is this worked out?" on a plan card spells the formula with the numbers of that very run', async () => {
  const user = userEvent.setup()
  const section = renderTry()
  await user.click(section.getByRole('button', { name: 'Tính ba phương án' }))
  expect(await section.findByText('Đã tính xong 3 phương án cho 104 kiện.')).toBeInTheDocument()

  const plan = within(section.getByRole('group', { name: 'Phương án C' }))
  const toggle = plan.getByRole('button', { name: 'Tính thế nào? — Phương án C' })
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(plan.queryByText(/chiều dài thùng/)).not.toBeInTheDocument()
  await user.click(toggle)

  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  // 480 ÷ 520 = 92,3 %
  expect(plan.getByText(/mặt sau của kiện xa nhất \(480 cm\) ÷ chiều dài thùng \(520 cm\) = 92,3%\./)).toBeInTheDocument()
  expect(plan.getByText('Đếm kiện có chỗ trong thùng: 104 trên 104 kiện của lần chạy.')).toBeInTheDocument()
  expect(plan.getByText(/hai điểm giao liền nhau nằm chung = 80 cm\./)).toBeInTheDocument()
  expect(plan.getByText(/cộng 104 kiện đã xếp = 100\.200 kg·cm\./)).toBeInTheDocument()
  expect(plan.queryByText(/mock|\bAI\b/i)).not.toBeInTheDocument()
})

test('the section has two tabs; the axle tab is only built when opened, and the run survives a round trip', async () => {
  const user = userEvent.setup()
  const section = renderTry()
  const tabs = within(section.getByRole('tablist', { name: 'Chọn bản thử' }))
  expect(tabs.getByRole('tab', { name: 'Xếp thử xe của bạn' })).toHaveAttribute('aria-selected', 'true')
  expect(section.queryByRole('slider')).not.toBeInTheDocument()
  await retype(user, field(section, 'Thùng xe', 'Dài (cm)'), '540')
  await user.click(section.getByRole('button', { name: 'Tính ba phương án' }))
  expect(await section.findByText('Đã tính xong 3 phương án cho 104 kiện.')).toBeInTheDocument()

  await user.click(tabs.getByRole('tab', { name: 'Tải trục' }))
  expect(section.getAllByRole('slider')).toHaveLength(2)
  expect(section.queryByRole('form', { name: 'Thùng xe và kiện hàng của bạn' })).not.toBeInTheDocument()

  await user.click(tabs.getByRole('tab', { name: 'Xếp thử xe của bạn' }))
  expect(field(section, 'Thùng xe', 'Dài (cm)')).toHaveValue('540')
  expect(section.getByRole('group', { name: 'Phương án A' })).toBeInTheDocument()
  expect(section.queryByRole('slider')).not.toBeInTheDocument()
})

test('the axle tab shows the load on both axles of the sample truck and says so in words when one is over its limit', async () => {
  const user = userEvent.setup()
  const section = renderTry()
  await user.click(section.getByRole('tab', { name: 'Tải trục' }))

  // Xe mẫu 3,5 tấn: trục trước ở −100 cm (rỗng 1.900 kg, giới hạn 2.800 kg), trục sau ở 342,5 cm (rỗng 1.500 kg, giới hạn 5.200 kg).
  // Mở ở 3.500 kg, trọng tâm 260 cm: trục sau 1.500 + 3.500 × 360 ÷ 442,5 = 4.347 kg, trục trước 1.900 + 653 = 2.553 kg
  const mass = section.getByRole('slider', { name: 'Khối lượng hàng' })
  const center = section.getByRole('slider', { name: 'Trọng tâm hàng, tính từ vách trước' })
  expect(mass).toHaveAttribute('aria-valuetext', '3.500 kg')
  expect(center).toHaveAttribute('aria-valuetext', '260 cm')
  expect(section.getByText('2.553 kg / 2.800 kg')).toBeInTheDocument()
  expect(section.getByText('4.347 kg / 5.200 kg')).toBeInTheDocument()
  expect(section.getByText('Cả hai trục trong giới hạn.')).toBeInTheDocument()
  expect(section.queryByText(/Vượt \d/)).not.toBeInTheDocument()

  // Dồn hàng về phía cabin, trọng tâm 100 cm: trục sau 1.500 + 3.500 × 200 ÷ 442,5 = 3.082 kg, trục trước 1.900 + 1.918 = 3.818 kg
  fireEvent.change(center, { target: { value: '100' } })
  expect(section.getByText('3.818 kg / 2.800 kg')).toBeInTheDocument()
  expect(section.getByText('3.082 kg / 5.200 kg')).toBeInTheDocument()
  expect(section.getByText(/Vượt 1\.018 kg/)).toBeInTheDocument()
  expect(section.getByText('Trục trước vượt giới hạn 1.018 kg — lùi hàng về phía cửa sau hoặc bớt hàng.')).toBeInTheDocument()

  // Bớt hàng còn 1.000 kg: trục trước 1.900 + 1.000 − 452 = 2.448 kg, lại trong giới hạn
  fireEvent.change(mass, { target: { value: '1000' } })
  expect(section.getByText('2.448 kg / 2.800 kg')).toBeInTheDocument()
  expect(section.getByText('Cả hai trục trong giới hạn.')).toBeInTheDocument()

  await user.click(section.getByRole('button', { name: 'Tính thế nào? — tải trục' }))
  expect(section.getByText('Tải khi xe rỗng 1.900 kg + phần hàng 548 kg = 2.448 kg; giới hạn của trục là 2.800 kg.')).toBeInTheDocument()
  expect(section.queryByText('MOCK RESULT')).not.toBeInTheDocument()
})
