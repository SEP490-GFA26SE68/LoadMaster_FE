import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { installMatchMedia, type MatchMediaControl } from '@/test/match-media'
import { signedInAs } from '@/test/signed-in'
import { TripListPage } from './TripListPage'

const SLOW = { timeout: 4000 }
const PHONE = '(max-width: 767.98px)'

let media: MatchMediaControl
beforeEach(() => {
  media = installMatchMedia({ [PHONE]: true })
})
afterEach(() => media.restore())

/** Seam: danh sách chuyến của kho mẫu trên màn hẹp hơn 768 px — mỗi chuyến một thẻ thay cho dòng bảng. */
function renderList(url = '/chuyen') {
  signedInAs('dispatcher')
  const router = createMemoryRouter(
    [
      { path: '/chuyen', element: <TripListPage /> },
      { path: '/chuyen/:tripId', element: <p>Chi tiết chuyến</p> },
    ],
    { initialEntries: [url] },
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <I18nProvider>
      <AuthProvider>
        <QueryClientProvider client={client}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </AuthProvider>
    </I18nProvider>,
  )
  return { user: userEvent.setup(), router }
}

async function findCard(code: string) {
  const link = await screen.findByRole('link', { name: code }, SLOW)
  const card = link.closest('li')
  if (!card) throw new Error(`Không thấy thẻ của ${code}`)
  return card
}

const tripIds = () => screen.getAllByRole('link', { name: /^TRIP-/ }).map((link) => link.textContent)

test('below 768 px every trip is a card under its run date, with the facts of its table row', async () => {
  renderList()
  const card = await findCard('TRIP-2026-0914')
  expect(screen.queryByRole('table')).toBeNull()
  expect(tripIds()[0]).toBe('TRIP-014')
  expect(tripIds()).toHaveLength(15)

  expect(within(card).getByRole('heading', { level: 3 }).textContent).not.toBe('')
  expect(card).toHaveTextContent('Đã lập kế hoạch')
  expect(card).toHaveTextContent('Đã duyệt')
  expect(card).toHaveTextContent('Hyundai HD210')
  expect(card).toHaveTextContent('60C-446.32')
  expect(card).toHaveTextContent('Phạm Quốc Dũng')
  expect(card).toHaveTextContent('132 kiện')
  // Ngày chạy là tiêu đề của nhóm thẻ, kèm số chuyến của ngày đó
  const day = screen.getByRole('region', { name: /14\/09(\/2026)?\s*4 chuyến$/ })
  expect(day).toContainElement(card)
  expect(within(day).getAllByRole('listitem').filter((item) => within(item).queryByRole('heading'))).toHaveLength(4)

  // Dòng phụ dưới chip và chuyến chưa gán tài xế nói như ở bảng
  expect(await findCard('TRIP-011')).toHaveTextContent('Đang xếp 110 / 280')
  expect(await findCard('TRIP-013')).toHaveTextContent('Lỗi thời — cần tối ưu lại')
  expect(await findCard('TRIP-014')).toHaveTextContent('Chưa gán tài xế')
  expect(await findCard('TRIP-014')).toHaveTextContent('2 điểm')
})

test('a card opens its trip, from the keyboard too', async () => {
  const { user, router } = renderList()
  const link = within(await findCard('TRIP-014')).getByRole('link')
  link.focus()
  await user.keyboard('{Enter}')
  await waitFor(() => expect(router.state.location.pathname).toBe('/chuyen/TRIP-014'))
})

test('the cards keep the sorting of the table: pick a column, flip the order, run date moves into the card', async () => {
  const { user, router } = renderList()
  await findCard('TRIP-014')
  await user.click(screen.getByRole('combobox', { name: 'Sắp theo' }))
  const options = await screen.findAllByRole('option')
  expect(options.map((option) => option.textContent)).toStrictEqual(['Ngày chạy', 'Tuyến', 'Mã chuyến', 'Xe', 'Tài xế', 'Kiện', 'Lấp đầy'])
  await user.click(screen.getByRole('option', { name: 'Kiện' }))
  // Cột số đi từ lớn tới nhỏ trước, như khi bấm tiêu đề cột của bảng
  await waitFor(() => expect(tripIds()[0]).toBe('TRIP-008'))
  expect(screen.queryByRole('region', { name: /chuyến$/ })).toBeNull()
  expect(await findCard('TRIP-2026-0914')).toHaveTextContent(/Thứ Hai, 14\/09/)

  await user.click(screen.getByRole('button', { name: 'Giảm dần' }))
  await waitFor(() => expect(tripIds().at(-1)).toBe('TRIP-008'))
  expect(router.state.location.search).toContain('sap-xep=packageCount')
  expect(screen.getByRole('button', { name: 'Tăng dần' })).toBeInTheDocument()
})

test('filters and pages work on the cards; no match offers to clear the filters', async () => {
  const { user } = renderList('/chuyen?so-dong=10')
  await findCard('TRIP-014')
  expect(tripIds()).toHaveLength(10)
  await user.click(screen.getByRole('button', { name: 'Trang sau' }))
  await waitFor(() => expect(tripIds()).toHaveLength(5))

  await user.type(screen.getByRole('searchbox'), 'không có chuyến này')
  const empty = await screen.findByText('Không có kết quả khớp bộ lọc', {}, SLOW)
  expect(screen.queryByRole('link', { name: /^TRIP-/ })).toBeNull()
  const clear = screen.getAllByRole('button', { name: 'Xoá lọc' }).at(-1)
  expect(empty).toBeInTheDocument()
  if (clear) await user.click(clear)
  await waitFor(() => expect(tripIds()).toHaveLength(10))
})

test('from 768 px the table is back with the same trips', async () => {
  renderList()
  await findCard('TRIP-014')
  act(() => media.set(PHONE, false))
  expect(screen.getByRole('table')).toBeInTheDocument()
  expect(screen.queryByRole('combobox', { name: 'Sắp theo' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Nhóm theo ngày chạy · mới nhất trước' })).toBeInTheDocument()
  expect(tripIds()).toHaveLength(15)
})
