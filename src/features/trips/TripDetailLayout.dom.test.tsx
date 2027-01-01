import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { expect, test } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { I18nProvider } from '@/lib/i18n'
import { getMockDb } from '@/lib/mock-db'
import { twoCartonRequest, twoCartonResult, twoCartonTrip } from '@/test/mock-db-samples'
import { signedInAs } from '@/test/signed-in'
import { TripDetailPage } from './TripDetailPage'

const SLOW = { timeout: 8000 }

/** Seam: kho seed → Chi tiết chuyến bản kho mẫu. Màn chỉ nói điều cần làm; điều đang đúng thu lại một dòng. */
function renderDetail(tripId: string) {
  signedInAs('dispatcher')
  const router = createMemoryRouter([{ path: '/chuyen/:tripId', element: <TripDetailPage /> }], { initialEntries: [`/chuyen/${tripId}`] })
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

const region = (name: string) => screen.findByRole('region', { name }, SLOW)

/** TRIP-012 của seed: đã lập kế hoạch, hai dòng kiện gõ tay cùng loại hàng, không yêu cầu giao, đạt cả tám mục kiểm tra. */
const READY_TRIP = 'TRIP-012'

test('a trip that passes every check says so in one line, and the full list opens on demand', async () => {
  const user = renderDetail(READY_TRIP)
  const checks = within(await region('Kiểm tra trước khi tối ưu'))
  expect(await checks.findByText('Sẵn sàng tối ưu', {}, SLOW)).toBeInTheDocument()
  expect(checks.queryAllByRole('listitem')).toHaveLength(0)

  await user.click(checks.getByRole('button', { name: 'Xem đủ 8 mục kiểm tra', expanded: false }))
  expect(checks.getAllByRole('listitem')).toHaveLength(8)
  await user.click(checks.getByRole('button', { name: 'Thu gọn', expanded: true }))
  expect(checks.queryAllByRole('listitem')).toHaveLength(0)
})

test('a trip that is not ready lists only what still needs work', async () => {
  const trip = await getMockDb().createTrip(twoCartonTrip())
  const user = renderDetail(trip.id)
  const checks = within(await region('Kiểm tra trước khi tối ưu'))
  expect(await checks.findByText('Chưa sẵn sàng tối ưu', {}, SLOW)).toBeInTheDocument()
  // Điểm 2 chưa có kiện (cảnh báo) và chưa chốt thứ tự (chặn); sáu mục đạt không chiếm chỗ
  expect(checks.getAllByRole('listitem')).toHaveLength(2)
  expect(checks.queryByText('Đã chọn xe')).toBeNull()
  await user.click(checks.getByRole('button', { name: 'Xem đủ 8 mục kiểm tra' }))
  expect(checks.getByText('Đã chọn xe')).toBeInTheDocument()
})

test('volume and weight are told once, next to what the vehicle can take', async () => {
  renderDetail(READY_TRIP)
  const side = within(await screen.findByRole('complementary', { name: 'Tóm tắt hàng hoá' }, SLOW))
  expect(side.getByText('70 kiện')).toBeInTheDocument()
  expect(side.getAllByText(/7,4 m³/)).toHaveLength(1)
  expect(side.getAllByText(/2\.100 kg/)).toHaveLength(1)
})

test('the issues column and its filter only show up when a package has an issue', async () => {
  renderDetail(READY_TRIP)
  const packages = within(await region('Kiện hàng'))
  expect(packages.queryByRole('columnheader', { name: 'Lỗi' })).toBeNull()
  expect(packages.queryByRole('button', { name: 'Chỉ kiện có lỗi' })).toBeNull()
})

test('a package that cannot go through the door brings the issues column back', async () => {
  const sample = twoCartonTrip()
  const trip = await getMockDb().createTrip({ ...sample, packages: sample.packages.map((pkg, index) => (index === 0 ? { ...pkg, lengthCm: 900, widthCm: 900, heightCm: 900 } : pkg)) })
  renderDetail(trip.id)
  const packages = within(await region('Kiện hàng'))
  expect(packages.getByRole('columnheader', { name: 'Lỗi' })).toBeInTheDocument()
  expect(packages.getByRole('button', { name: 'Chỉ kiện có lỗi' })).toBeInTheDocument()
})

test('cards with nothing in them keep their action and drop the explanations', async () => {
  renderDetail(READY_TRIP)
  const requirements = within(await region('Yêu cầu giao của chuyến'))
  expect(await requirements.findByText('0 yêu cầu', {}, SLOW)).toBeInTheDocument()
  expect(requirements.getByRole('button', { name: 'Đưa yêu cầu vào chuyến' })).toBeInTheDocument()
  expect(requirements.getByRole('link', { name: 'Tất cả yêu cầu giao' })).toBeInTheDocument()
  expect(requirements.queryAllByRole('paragraph')).toHaveLength(0)

  const pool = within(await region('Kiện đưa thẳng từ kho kiện'))
  expect(await pool.findByText('0 kiện', {}, SLOW)).toBeInTheDocument()
  expect(pool.getByRole('button', { name: 'Thêm kiện từ kho kiện' })).toBeInTheDocument()
  expect(pool.queryAllByRole('paragraph')).toHaveLength(0)

  // Cả chuyến một loại hàng: một dòng nói loại, không nhắc lại số kiện
  const groups = within(await region('Phân nhóm hàng'))
  expect(await groups.findByText('Thường', {}, SLOW)).toBeInTheDocument()
  expect(groups.queryByRole('list')).toBeNull()
})

test('packages the warehouse reports missing come before the route: the trip waits for that decision', async () => {
  const db = getMockDb()
  db.restoreSession('US-0001')
  const { id } = await db.createTrip(twoCartonTrip())
  const revision = await db.addRevision({ tripId: id, request: twoCartonRequest(), result: twoCartonResult() })
  await db.approveRevision(revision.id, [])
  db.restoreSession('US-0003')
  await db.startLoading(id)
  await db.reportStagingShortage(id, 'PKG-001-01')
  renderDetail(id)
  const missing = await region('Kiện kho báo thiếu')
  const route = await region('Sơ đồ tuyến')
  expect(missing.compareDocumentPosition(route) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

test('delivery stops are a vertical list: the drag handle is moved with the up and down arrows', async () => {
  renderDetail(READY_TRIP)
  const route = within(await region('Sơ đồ tuyến'))
  expect(await route.findAllByRole('button', { name: /^Kéo để đổi thứ tự/ }, SLOW)).not.toHaveLength(0)
  expect(document.body).toHaveTextContent('dùng mũi tên lên xuống để dời')
})
