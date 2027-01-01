import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { I18nProvider } from '@/lib/i18n'
import type { PlannerTiming } from '../operations/handling-schedule'
import type { SceneStop } from '../scene-input'
import { StopTimesPanel } from './StopTimesPanel'

/** Seam: bảng "Giờ đến và thời gian dỡ" của hộp Chi tiết Planner — mỗi điểm giao một dòng, bấm dòng mới mở phần chi tiết. */
const STOPS: readonly SceneStop[] = [
  { number: 1, name: 'Co.opmart Bình Dương', packageCount: 40, deadline: '2026-09-14T03:00:00.000Z', eta: '2026-09-14T02:10:00.000Z', deadlineStatus: 'OK' },
  { number: 2, name: 'Bách Hoá Xanh Dĩ An', packageCount: 5, deadline: '2026-09-14T04:00:00.000Z', eta: '2026-09-14T04:45:00.000Z', deadlineStatus: 'MISSED' },
  { number: 3, name: 'Long Châu Biên Hoà', packageCount: 1, eta: '2026-09-14T06:05:00.000Z' },
]
const TIMES = [
  { stop: 1, count: 40, moved: 2, seconds: 432 },
  { stop: 2, count: 5, moved: 0, seconds: 44.6 },
  { stop: 3, count: 1, moved: 0, seconds: 8.5 },
]
const timingOf = (stops: typeof TIMES): PlannerTiming => ({
  loading: () => { throw new Error('Bảng chỉ đọc lượt dỡ') },
  unloading: () => ({ stepSeconds: [], secondsByStep: new Map(), stops, totalSeconds: stops.reduce((sum, stop) => sum + stop.seconds, 0) }) as unknown as ReturnType<PlannerTiming['unloading']>,
})

function show(stops: readonly SceneStop[] = STOPS, options: { mock?: boolean; times?: typeof TIMES } = {}) {
  render(<I18nProvider><StopTimesPanel stops={stops} timing={timingOf(options.times ?? TIMES)} mock={options.mock ?? true} /></I18nProvider>)
  return within(screen.getByRole('region', { name: 'Giờ đến và thời gian dỡ' }))
}
const headers = (panel: ReturnType<typeof show>) => panel.queryAllByRole('columnheader').map((cell) => cell.textContent)

test('one row per stop: arrival, deadline status in words, rounded unloading time; the figures say where they come from', () => {
  const panel = show()
  expect(headers(panel)).toStrictEqual(['Điểm giao', 'Giờ đến', 'Thời gian dỡ'])
  const row = (name: string) => within(panel.getByRole('button', { name }).closest('tr')!)
  expect(row('Điểm 1 · Co.opmart Bình Dương').getByText('Kịp hạn')).toBeInTheDocument()
  expect(row('Điểm 1 · Co.opmart Bình Dương').getAllByRole('cell').map((cell) => cell.textContent)).toStrictEqual(['09:10', '≈ 7 phút'])
  expect(row('Điểm 2 · Bách Hoá Xanh Dĩ An').getByText('Trễ hạn dự kiến')).toBeInTheDocument()
  expect(row('Điểm 2 · Bách Hoá Xanh Dĩ An').getAllByRole('cell').map((cell) => cell.textContent)).toStrictEqual(['11:45', '≈ 45 giây'])
  expect(row('Điểm 3 · Long Châu Biên Hoà').getByText('Không có hạn')).toBeInTheDocument()
  expect(panel.getByText('MOCK RESULT').parentElement).toHaveTextContent('Giờ đến, mức hạn')
  expect(panel.getByText('Ước tính').parentElement).toHaveTextContent('Thời gian dỡ')
  expect(panel.getByText('Cả chuyến ≈ 8 phút 5 giây')).toBeInTheDocument()
  expect(panel.getByText('Ước tính theo giả định bốc tay — chưa phải số đo của công ty')).toBeInTheDocument()
})

test('pressing anywhere on a row opens its details, pressing again closes them; the keyboard toggles once per key press', async () => {
  const user = userEvent.setup()
  const panel = show()
  const first = panel.getByRole('button', { name: 'Điểm 1 · Co.opmart Bình Dương' })
  expect(first).toHaveAttribute('aria-expanded', 'false')
  expect(panel.queryByText('Hạn giao 10:00 14/09/2026')).not.toBeInTheDocument()

  await user.click(panel.getByText('09:10'))
  expect(first).toHaveAttribute('aria-expanded', 'true')
  const details = document.getElementById(first.getAttribute('aria-controls')!)!
  expect([...details.querySelectorAll('li')].map((item) => item.textContent)).toStrictEqual([
    'Dự kiến đến 09:10 14/09/2026', 'Hạn giao 10:00 14/09/2026', 'Dỡ 40 kiện ≈ 7 phút 12 giây', 'Dời 2 kiện chắn lối',
  ])
  await user.click(first)
  expect(first).toHaveAttribute('aria-expanded', 'false')
  expect(details).not.toBeInTheDocument()

  first.focus()
  await user.keyboard('{Enter}')
  expect(first).toHaveAttribute('aria-expanded', 'true')
  await user.keyboard(' ')
  expect(first).toHaveAttribute('aria-expanded', 'false')
})

test('the details of a stop without a deadline do not repeat what its row already says', async () => {
  const panel = show()
  const third = panel.getByRole('button', { name: 'Điểm 3 · Long Châu Biên Hoà' })
  await userEvent.click(third)
  const details = document.getElementById(third.getAttribute('aria-controls')!)!
  expect([...details.querySelectorAll('li')].map((item) => item.textContent)).toStrictEqual(['Dự kiến đến 13:05 14/09/2026', 'Dỡ 1 kiện ≈ 9 giây'])
})

test('a trip whose route is not optimised has no arrival column, only the reason; the unloading time stays', () => {
  const panel = show(STOPS.map(({ number, name, packageCount, deadline }) => ({ number, name, packageCount, ...(deadline ? { deadline } : {}) })))
  expect(panel.getByText('Chuyến chưa có giờ đến dự kiến nên chưa so được với hạn giao.')).toBeInTheDocument()
  expect(headers(panel)).toStrictEqual(['Điểm giao', 'Thời gian dỡ'])
  expect(panel.queryByText('MOCK RESULT')).not.toBeInTheDocument()
  expect(panel.getByText('≈ 7 phút')).toBeInTheDocument()
})

test('arrival times of the server carry no MOCK RESULT; a stop it has no arrival for says so and never claims to have no deadline', () => {
  const panel = show([STOPS[0]!, { number: 2, name: 'Bách Hoá Xanh Dĩ An', packageCount: 0, deadline: '2026-09-14T04:00:00.000Z' }], { mock: false, times: [TIMES[0]!] })
  expect(panel.queryByText('MOCK RESULT')).not.toBeInTheDocument()
  expect(panel.getByText('Ước tính')).toBeInTheDocument()
  const second = within(panel.getByRole('button', { name: 'Điểm 2 · Bách Hoá Xanh Dĩ An' }).closest('tr')!)
  expect(second.getAllByRole('cell').map((cell) => cell.textContent)).toStrictEqual(['Chưa có giờ đến', 'Không có kiện'])
  expect(second.queryByText('Không có hạn')).not.toBeInTheDocument()
})

test('a plan without packages has no unloading column, total or assumptions, only the reason', () => {
  const panel = show(STOPS, { times: [] })
  expect(headers(panel)).toStrictEqual(['Điểm giao', 'Giờ đến'])
  expect(panel.getByText('Phương án chưa xếp kiện nào nên chưa có thời gian dỡ.')).toBeInTheDocument()
  expect(panel.queryByText('Ước tính')).not.toBeInTheDocument()
  expect(panel.queryByText(/^Cả chuyến/)).not.toBeInTheDocument()
})
