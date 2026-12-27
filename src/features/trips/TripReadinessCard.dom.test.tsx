import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { getMockDb } from '@/lib/mock-db'
import { twoCartonTrip } from '@/test/mock-db-samples'
import { signedInAs } from '@/test/signed-in'
import type { Role } from '@/types/user'
import { TripDetailPage } from './TripDetailPage'

const SLOW = { timeout: 8000 }

/** Seam: kho seed → `trip-extras-api.ts` / `requirements-api.ts` → hook → Chi tiết chuyến (LM-104 luồng 2, FE-4b-01). */
function renderDetail(tripId: string, role: Role) {
  signedInAs(role)
  const router = createMemoryRouter(
    [
      { path: '/chuyen/:tripId', element: <TripDetailPage /> },
      { path: '/chuyen/:tripId/sua', element: <p>Form sửa chuyến</p> },
      { path: '/yeu-cau-giao', element: <p>Yêu cầu giao</p> },
    ],
    { initialEntries: [`/chuyen/${tripId}`] },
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
  return userEvent.setup()
}

test('a draft trip without packages is not ready; putting a requirement on it adds its stop and its packages, and confirming the stop order makes it ready without optimizing a route', async () => {
  const trip = await getMockDb().createTrip({ ...twoCartonTrip(), packages: [] })
  const user = renderDetail(trip.id, 'dispatcher')

  const card = within(await screen.findByRole('region', { name: 'Kiểm tra trước khi tối ưu' }, SLOW))
  expect(await card.findByText('Chưa sẵn sàng tối ưu', {}, SLOW)).toBeInTheDocument()
  expect(card.getByText('Chưa có kiện nào')).toBeInTheDocument()
  expect(card.getByText('3 điểm giao chưa có kiện')).toBeInTheDocument()
  // Chuyến còn Nháp: chưa có kiện và chưa chốt thứ tự điểm giao
  expect(card.getByText('Chưa chốt thứ tự điểm giao. Bấm "Chốt thứ tự" ở sơ đồ tuyến')).toBeInTheDocument()
  expect(card.getByText('2 mục đang chặn tối ưu. Sửa xong rồi chạy tối ưu.')).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'Yêu cầu giao của chuyến' })).getByText('0 yêu cầu')).toBeInTheDocument()
  // Mục đã đạt không nằm trong danh sách; mở đủ để theo dõi từng mục tới lúc đạt
  await user.click(card.getByRole('button', { name: 'Xem đủ 8 mục kiểm tra' }))

  // Lối sửa ngay tại chỗ: đưa yêu cầu giao vào chuyến — chỉ chọn yêu cầu chờ; điểm giao tự sinh. Điểm 2 của chuyến mẫu cùng địa chỉ
  // nhưng chưa có toạ độ nên không gộp: chuyến có thêm điểm 4
  await user.click(card.getAllByRole('button', { name: 'Đưa yêu cầu vào chuyến' })[0]!)
  const dialog = within(await screen.findByRole('dialog', { name: `Đưa yêu cầu giao vào ${trip.name}` }, SLOW))
  await user.click(await dialog.findByRole('combobox', { name: 'Yêu cầu giao' }, SLOW))
  await user.click(await screen.findByRole('option', { name: /^REQ-006 · Kho Bách Hoá Xanh Dĩ An/ }))
  expect(dialog.getByRole('status')).toHaveTextContent('Điểm giao: chuyến có thêm điểm 4 · Kho Bách Hoá Xanh Dĩ An ở cuối tuyến.')
  await user.click(dialog.getByRole('button', { name: 'Đưa vào chuyến' }))

  // Đã có kiện; còn lại đúng một mục chặn — chưa chốt thứ tự
  expect(await card.findByText('10 kiện', {}, SLOW)).toBeInTheDocument()
  expect(card.getByText('1 mục đang chặn tối ưu. Sửa xong rồi chạy tối ưu.')).toBeInTheDocument()
  expect(card.getByText('Chưa sẵn sàng tối ưu')).toBeInTheDocument()
  const requirements = within(await screen.findByRole('region', { name: 'Yêu cầu giao của chuyến' }, SLOW))
  expect(await requirements.findByText('REQ-006', {}, SLOW)).toBeInTheDocument()
  expect(requirements.getByText(/^Điểm 4 · Kho Bách Hoá Xanh Dĩ An · /)).toHaveTextContent('Điểm 4 · Kho Bách Hoá Xanh Dĩ An · Hạn 11:00 16/09/2026 · 10 kiện')

  // Ba điểm của chuyến mẫu chưa có toạ độ: không tối ưu tuyến được nhưng chốt thứ tự là đủ để tối ưu xếp hàng
  await user.click(screen.getByRole('button', { name: 'Chốt thứ tự' }))
  expect(await card.findByText('Đã chốt thứ tự điểm giao (4 điểm)', {}, SLOW)).toBeInTheDocument()
  expect(card.queryByText('Chưa sẵn sàng tối ưu')).toBeNull()
})

test('the manager sees the check without ways to change the trip', async () => {
  const trip = await getMockDb().createTrip({ ...twoCartonTrip(), packages: [] })
  renderDetail(trip.id, 'companyManager')

  const card = within(await screen.findByRole('region', { name: 'Kiểm tra trước khi tối ưu' }, SLOW))
  expect(await card.findByText('Chưa sẵn sàng tối ưu', {}, SLOW)).toBeInTheDocument()
  // Chỉ có nút mở đủ các mục, không có lối sửa nào
  expect(card.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['Xem đủ 8 mục kiểm tra'])
  expect(card.queryByRole('link')).toBeNull()
  expect(screen.queryByRole('region', { name: 'Yêu cầu giao của chuyến' })).toBeNull()
})
