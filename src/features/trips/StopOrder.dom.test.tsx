import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { toast, Toaster } from 'sonner'
import { afterEach, expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { getMockDb, type DeliveryStop } from '@/lib/mock-db'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { TripDetailPage } from './TripDetailPage'

/**
 * Ba cách chọn thứ tự điểm giao ở Chi tiết chuyến, trên kho mẫu thật: giữ thứ tự đã nhập, tự sắp lại, tối ưu tuyến. Ba điểm cách Kho
 * Long Bình 0,3° · 0,1° · 0,2° kinh độ nên tối ưu tuyến ra B → C → A, khác hẳn thứ tự đã nhập. Kéo thả thật (dnd-kit) cần kích thước
 * phần tử nên ở `e2e/stop-order.spec.ts`; ở đây là hai nút mũi tên, bấm bằng bàn phím.
 */
const SLOW = { timeout: 8000 }

// sonner giữ toast ngoài cây React: không bỏ thì test sau thấy toast của test trước
afterEach(() => { toast.dismiss() })

const LAT = 10.9294
const A: DeliveryStop = { id: 'STOP-01', name: 'Điểm A', address: 'Đường A', lat: LAT, lng: 106.5747 }
const B: DeliveryStop = { id: 'STOP-02', name: 'Điểm B', address: 'Đường B', lat: LAT, lng: 106.7747 }
const C: DeliveryStop = { id: 'STOP-03', name: 'Điểm C', address: 'Đường C', lat: LAT, lng: 106.6747 }

function renderTrip(tripId: string, role: Role = 'dispatcher') {
  signedInAs(role)
  const router = createMemoryRouter([{ path: '/chuyen/:tripId', element: <TripDetailPage /> }, { path: '*', element: <p>Màn khác</p> }], { initialEntries: [`/chuyen/${tripId}`] })
  render(
    <I18nProvider>
      <AuthProvider>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <RouterProvider router={router} />
          <Toaster />
        </QueryClientProvider>
      </AuthProvider>
    </I18nProvider>,
  )
  return userEvent.setup()
}

async function newTrip(name: string, stops: DeliveryStop[]) {
  const db = getMockDb()
  db.restoreSession('US-0001')
  return db.createTrip({ name, vehicleId: 'VEHICLE-001', stops, packages: [], scheduledDate: '2099-12-31', departureAt: '2099-12-31T08:00:00+07:00' })
}

const route = () => within(screen.getByRole('region', { name: 'Sơ đồ tuyến' }))
const panel = () => within(screen.getByRole('region', { name: 'Thứ tự điểm giao' }))
const stopItems = () => within(route().getByRole('list', { name: /^Kho xuất phát rồi/ })).getAllByRole('listitem').slice(1)
const stopNames = () => stopItems().map((item) => item.querySelector('.line-clamp-2')?.textContent)
const savedNames = async (tripId: string) => (await getMockDb().getTrip(tripId)).stops.map((stop) => stop.name)
const button = (name: string) => screen.findByRole('button', { name }, SLOW)

test('giữ thứ tự đã nhập: một lần bấm là chuyến Đã lập kế hoạch, thứ tự y nguyên và có giờ đến, không cần tối ưu tuyến', async () => {
  const trip = await newTrip('Giữ thứ tự', [A, B, C])
  const user = renderTrip(trip.id)
  const confirm = await button('Chốt thứ tự')
  expect(panel().getByText('Chưa chốt')).toBeInTheDocument()
  // Ba cách đứng cạnh nhau, cách đang dùng là giữ thứ tự
  const ways = within(panel().getByRole('list', { name: 'Ba cách chọn thứ tự điểm giao' })).getAllByRole('listitem')
  expect(ways.map((way) => way.querySelector('h3')?.textContent)).toStrictEqual(['Giữ thứ tự đã nhập', 'Tự sắp lại', 'Tối ưu tuyến (tuỳ chọn)'])
  expect(ways.map((way) => way.getAttribute('aria-current'))).toStrictEqual(['true', null, null])

  confirm.focus()
  await user.keyboard('{Enter}')
  expect(await screen.findByText('Đã chốt thứ tự 3 điểm giao', {}, SLOW)).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('banner')).toHaveTextContent('Đã lập kế hoạch'), SLOW)
  expect(stopNames()).toStrictEqual(['Điểm A', 'Điểm B', 'Điểm C'])
  expect(await savedNames(trip.id)).toStrictEqual(['Điểm A', 'Điểm B', 'Điểm C'])
  await waitFor(() => expect(stopItems()[0]).toHaveTextContent(/Dự kiến đến \d{2}:\d{2} 31\/12/), SLOW)
  expect(panel().getByText('Đã chốt')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Chốt thứ tự' })).toBeNull()
})

test('tự sắp lại bằng bàn phím: chưa chốt thì chưa lưu, trả về được, chốt xong là đúng thứ tự đã sắp', async () => {
  const trip = await newTrip('Tự sắp lại', [A, B, C])
  const user = renderTrip(trip.id)
  const earlier = await button('Đưa Điểm C lên trước')
  expect(screen.getByRole('button', { name: 'Đưa Điểm A lên trước' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Đưa Điểm C ra sau' })).toBeDisabled()

  earlier.focus()
  await user.keyboard('{Enter}')
  expect(stopNames()).toStrictEqual(['Điểm A', 'Điểm C', 'Điểm B'])
  expect(panel().getByText('Chưa lưu')).toBeInTheDocument()
  expect(panel().getByText('Thứ tự mới chưa lưu. Bấm "Chốt thứ tự" để lưu, hoặc trả về thứ tự cũ.')).toBeInTheDocument()
  expect(within(stopItems()[1]!).getByText('trước là điểm 3')).toBeInTheDocument()
  expect(panel().getByRole('status')).toHaveTextContent('Đã đưa Điểm C tới điểm 2 trên 3. Thứ tự mới chưa lưu.')
  expect(await savedNames(trip.id)).toStrictEqual(['Điểm A', 'Điểm B', 'Điểm C'])

  // Tiêu điểm ở lại đúng nút; lên tới đầu hàng thì nút đó hết tác dụng nên tiêu điểm sang nút bên kia
  expect(screen.getByRole('button', { name: 'Đưa Điểm C lên trước' })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(stopNames()).toStrictEqual(['Điểm C', 'Điểm A', 'Điểm B'])
  expect(screen.getByRole('button', { name: 'Đưa Điểm C ra sau' })).toHaveFocus()

  await user.click(screen.getByRole('button', { name: 'Trả về thứ tự cũ' }))
  expect(stopNames()).toStrictEqual(['Điểm A', 'Điểm B', 'Điểm C'])
  expect(panel().queryByText('Chưa lưu')).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Đưa Điểm A ra sau' }))
  await user.click(screen.getByRole('button', { name: 'Chốt thứ tự' }))
  expect(await screen.findByText('Đã chốt thứ tự 3 điểm giao', {}, SLOW)).toBeInTheDocument()
  // Chuyến chưa có phương án xếp hàng nên không hỏi gì
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(async () => expect(await savedNames(trip.id)).toStrictEqual(['Điểm B', 'Điểm A', 'Điểm C']), SLOW)
  await waitFor(() => expect(screen.getByRole('banner')).toHaveTextContent('Đã lập kế hoạch'), SLOW)
})

test('tối ưu tuyến là tuỳ chọn; xong rồi vẫn tự sắp lại và chốt lại được, giờ đến tính lại', async () => {
  const trip = await newTrip('Tối ưu rồi sắp lại', [A, B, C])
  const user = renderTrip(trip.id)
  const optimize = await button('Tối ưu tuyến')
  optimize.focus()
  await user.keyboard('{Enter}')
  await waitFor(() => expect(stopNames()).toStrictEqual(['Điểm B', 'Điểm C', 'Điểm A']), SLOW)
  await waitFor(() => expect(stopItems()[0]).toHaveTextContent('Dự kiến đến 08:17 31/12'), SLOW)

  await user.click(screen.getByRole('button', { name: 'Đưa Điểm A lên trước' }))
  // Bản nháp chưa có giờ đến: giờ cũ là của thứ tự cũ
  expect(route().queryByText(/Dự kiến đến/)).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Chốt thứ tự' }))
  await waitFor(async () => expect(await savedNames(trip.id)).toStrictEqual(['Điểm B', 'Điểm A', 'Điểm C']), SLOW)
  await waitFor(() => expect(stopItems()[0]).toHaveTextContent('Dự kiến đến 08:17 31/12'), SLOW)
  expect(stopItems()[1]).not.toHaveTextContent('Dự kiến đến 08:49 31/12')
})

test('bấm Tối ưu tuyến khi chuyến đang có phương án xếp hàng: hỏi một lần rồi mới chạy, huỷ thì không đổi gì', async () => {
  const user = renderTrip('TRIP-012')
  await screen.findByRole('region', { name: 'Thứ tự điểm giao' }, SLOW)
  const optimizedAt = (await getMockDb().getTrip('TRIP-012')).routePlan?.optimizedAt
  await user.click(screen.getByRole('button', { name: 'Tối ưu tuyến' }))
  const dialog = await screen.findByRole('dialog', { name: 'Tối ưu tuyến có thể đổi thứ tự giao' })
  expect(dialog).toHaveTextContent('phương án xếp hàng')
  await user.click(within(dialog).getByRole('button', { name: 'Giữ thứ tự đang có' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), SLOW)
  expect((await getMockDb().getTrip('TRIP-012')).routePlan?.optimizedAt).toBe(optimizedAt)

  await user.click(screen.getByRole('button', { name: 'Tối ưu tuyến' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Vẫn tối ưu tuyến' }))
  await waitFor(async () => expect((await getMockDb().getTrip('TRIP-012')).routePlan?.optimizedAt).not.toBe(optimizedAt), SLOW)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), SLOW)
})

test('đổi thứ tự khi chuyến đang có phương án xếp hàng: hỏi đúng một lần, huỷ thì không ghi, đồng ý thì phương án lỗi thời', async () => {
  const user = renderTrip('TRIP-2026-0914')
  await screen.findByRole('region', { name: 'Thứ tự điểm giao' }, SLOW)
  const before = await savedNames('TRIP-2026-0914')
  await user.click(screen.getByRole('button', { name: `Đưa ${before[1]} lên trước` }))
  await user.click(screen.getByRole('button', { name: 'Chốt thứ tự' }))
  const dialog = await screen.findByRole('dialog', { name: 'Đổi thứ tự điểm giao?' })
  expect(dialog).toHaveTextContent('phải tối ưu xếp hàng lại rồi duyệt lại')
  // Hai thứ tự đặt cạnh nhau, đánh dấu điểm đổi chỗ
  const rows = within(within(dialog).getByRole('table', { name: 'So thứ tự cũ và mới' })).getAllByRole('row').slice(1)
  expect(rows[0]).toHaveTextContent(`1${before[0]}${before[1]}Đổi chỗ, trước là điểm 2`)
  expect(rows[2]).toHaveTextContent(`3${before[2]}${before[2]}`)
  expect(rows[2]).not.toHaveTextContent('Đổi chỗ')

  await user.click(within(dialog).getByRole('button', { name: 'Giữ thứ tự đang có' }))
  expect(await savedNames('TRIP-2026-0914')).toStrictEqual(before)
  expect(panel().getByText('Chưa lưu')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Chốt thứ tự' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Chốt thứ tự mới' }))
  expect(await screen.findByText('Phương án xếp hàng cũ đã lỗi thời. Tối ưu xếp hàng lại rồi duyệt lại.', {}, SLOW)).toBeInTheDocument()
  expect(await savedNames('TRIP-2026-0914')).toStrictEqual([before[1], before[0], ...before.slice(2)])
  await waitFor(() => expect(within(screen.getByRole('banner')).getByText('Lỗi thời — cần tối ưu lại')).toBeInTheDocument(), SLOW)
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('bấm Tối ưu tuyến khi đang có thứ tự tự sắp chưa lưu: hỏi trước khi bỏ bản đó', async () => {
  const trip = await newTrip('Tối ưu khi đang sắp', [A, B, C])
  const user = renderTrip(trip.id)
  await user.click(await button('Đưa Điểm A ra sau'))
  await user.click(screen.getByRole('button', { name: 'Tối ưu tuyến' }))
  const dialog = await screen.findByRole('dialog', { name: 'Tối ưu tuyến có thể đổi thứ tự giao' })
  expect(dialog).toHaveTextContent('Thứ tự bạn đang sắp chưa chốt nên sẽ mất.')
  await user.click(within(dialog).getByRole('button', { name: 'Giữ thứ tự đang có' }))
  // Giữ thì bản đang sắp còn nguyên và chưa có gì được lưu
  expect(stopNames()).toStrictEqual(['Điểm B', 'Điểm A', 'Điểm C'])
  expect(await savedNames(trip.id)).toStrictEqual(['Điểm A', 'Điểm B', 'Điểm C'])

  await user.click(screen.getByRole('button', { name: 'Tối ưu tuyến' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Vẫn tối ưu tuyến' }))
  await waitFor(async () => expect(await savedNames(trip.id)).toStrictEqual(['Điểm B', 'Điểm C', 'Điểm A']), SLOW)
  await waitFor(() => expect(stopNames()).toStrictEqual(['Điểm B', 'Điểm C', 'Điểm A']), SLOW)
  expect(panel().queryByText('Chưa lưu')).toBeNull()
})

test('điểm chưa có toạ độ: vẫn chốt được, màn nói đúng điểm nào và không vẽ giờ đến hay quãng đường', async () => {
  const trip = await newTrip('Thiếu toạ độ', [A, { id: 'STOP-02', name: 'Kho Tân An', address: 'Đường B' }])
  const user = renderTrip(trip.id)
  await user.click(await button('Chốt thứ tự'))
  await waitFor(() => expect(screen.getByRole('banner')).toHaveTextContent('Đã lập kế hoạch'), SLOW)
  expect(await panel().findByText('Chưa có quãng đường và giờ đến dự kiến', {}, SLOW)).toBeInTheDocument()
  expect(panel().getByText(/Điểm chưa có toạ độ: Kho Tân An\./)).toBeInTheDocument()
  expect(panel().getByText('Thứ tự giao đã lưu nên vẫn tối ưu xếp hàng được.')).toBeInTheDocument()
  expect(panel().getByRole('link', { name: 'Mở Yêu cầu giao' })).toHaveAttribute('href', '/yeu-cau-giao')
  expect(route().queryByText(/Dự kiến đến/)).toBeNull()
  expect(route().queryByText(/ km/)).toBeNull()

  // Tính lại mà vẫn thiếu toạ độ thì nói thật, không báo thành công
  await user.click(screen.getByRole('button', { name: 'Tính lại giờ đến' }))
  expect(await screen.findByText('Chưa tính được giờ đến. Thứ tự giao vẫn giữ nguyên.', {}, SLOW)).toBeInTheDocument()
  expect(screen.queryByText('Đã tính lại giờ đến dự kiến')).toBeNull()
})

test('chuyến bị huỷ ở nơi khác giữa lúc đang sắp: lệnh chốt bị từ chối, màn nói lý do và không báo thành công', async () => {
  const trip = await newTrip('Bị huỷ giữa chừng', [A, B, C])
  const user = renderTrip(trip.id)
  await user.click(await button('Đưa Điểm A ra sau'))
  await getMockDb().cancelTrip(trip.id, 'Khách hoãn giao')
  await user.click(await button('Chốt thứ tự'))
  expect(await screen.findByRole('alert', {}, SLOW)).toHaveTextContent(/chuyến/i)
  expect(screen.queryByText(/^Đã chốt thứ tự/)).toBeNull()
  expect(await savedNames(trip.id)).toStrictEqual(['Điểm A', 'Điểm B', 'Điểm C'])
})

test('người chỉ xem thấy thứ tự và trạng thái, không có nút chốt, sắp hay tối ưu', async () => {
  const trip = await newTrip('Quản lý xem', [A, B])
  renderTrip(trip.id, 'companyManager')
  await screen.findByRole('region', { name: 'Thứ tự điểm giao' }, SLOW)
  expect(panel().getByText('Chưa chốt')).toBeInTheDocument()
  expect(panel().getByText('Điều phối viên chưa chốt thứ tự giao của chuyến này.')).toBeInTheDocument()
  expect(stopNames()).toStrictEqual(['Điểm A', 'Điểm B'])
  expect(route().queryAllByRole('button', { name: /Chốt thứ tự|lên trước|ra sau|Tối ưu|Kéo/ })).toHaveLength(0)
})
