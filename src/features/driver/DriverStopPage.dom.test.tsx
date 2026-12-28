import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { expect, test, vi } from 'vitest'
import { getMockDb } from '@/lib/mock-db'
import { completeStop, LOAD, loadedTwoCartonTrip, renderDriver } from './driver-test-utils'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() } }))

/**
 * Một chuyến của tài xế `/tai-xe/diem-giao?chuyen=` (LM-087, FE-6-06): kho dùng chung → `driver-api.ts` → hook → màn, không giả lập module
 * nào. Tiến độ đọc/ghi trong kho. Các bài dùng chung kho, theo thứ tự: bài xem trước cho kho bắt đầu soạn hàng chuyến chính.
 */
const SEED_TRIP = 'TRIP-2026-0914'
const WRITE = { timeout: 5000 }

/** Mã kiện điểm `stop` theo `unloadingOrder` của bản duyệt mới nhất, đọc thẳng từ kho. */
async function approvedUnloadOrder(tripId: string, stop: number) {
  const approved = (await getMockDb().listRevisions(tripId)).findLast((revision) => revision.approvedAt !== undefined)
  const prefixes = approved?.request.packages.filter((pkg) => pkg.deliveryStop === stop).map((pkg) => `${pkg.id}-`) ?? []
  return (approved?.result.placements ?? [])
    .filter((p) => prefixes.some((prefix) => p.packageInstanceId.startsWith(prefix)))
    .toSorted((a, b) => a.unloadingOrder - b.unloadingOrder)
    .map((p) => p.packageInstanceId)
}

function rowIds(container: HTMLElement) {
  return [...container.querySelectorAll('li[data-package-id]')].map((row) => row.getAttribute('data-package-id'))
}

/** Gõ một mã vào hộp đối chiếu đang mở rồi bấm "Đối chiếu mã". */
async function typeCode(value: string) {
  const dialog = within(screen.getByRole('dialog'))
  await userEvent.type(dialog.getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' }), value)
  await userEvent.click(dialog.getByRole('button', { name: 'Đối chiếu mã' }))
}

test('without a trip the screen goes back to My trips', async () => {
  renderDriver('/tai-xe/diem-giao')
  expect(await screen.findByRole('heading', { level: 1, name: 'Chuyến của tôi' }, LOAD)).toBeInTheDocument()
}, 15_000)

test('a trip the warehouse is staging: preview of stop 1 in the approved unloading order, call and directions, nothing to start', async () => {
  // Kho bắt đầu soạn hàng chuyến chính: từ lúc đó chuyến hiện với tài xế (FE-6-01)
  const db = getMockDb()
  db.restoreSession('US-0003')
  await db.startLoading(SEED_TRIP)
  const { container } = renderDriver(`/tai-xe/diem-giao?chuyen=${SEED_TRIP}`)
  expect(await screen.findByRole('heading', { level: 1, name: 'Điểm 1 / 4' }, LOAD)).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Kho chưa xếp xong chuyến này: bạn xem trước được, chưa xuất phát được.')
  const expected = await approvedUnloadOrder(SEED_TRIP, 1)
  expect(expected).toHaveLength(38)
  // 38 kiện giống nhau là một dòng; mở ra mới thấy mã từng kiện, đúng thứ tự dỡ
  expect(rowIds(container)).toStrictEqual([])
  await userEvent.click(screen.getByRole('button', { name: /^38 × / }))
  expect(rowIds(container)).toStrictEqual(expected.slice(0, 10))
  expect(screen.getByRole('toolbar', { name: 'Chuyển trang danh sách kiện' })).toHaveTextContent('Trang 1 / 4 · kiện 1–10 / 38')
  // Dòng kiện chỉ hiện trạng thái: không có nút đánh dấu tay (FE-6-06)
  expect(container.querySelector('li[data-package-id] button')).toBeNull()
  expect(screen.getByRole('link', { name: 'Gọi Chị Hương' })).toHaveAttribute('href', 'tel:02837751122')
  expect(screen.getByText('Chị Hương · 0283 775 1122')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Chỉ đường tới Công ty TNHH Thực phẩm Sài Gòn' })).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Tuyến tới Công ty TNHH Thực phẩm Sài Gòn' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Xem vị trí hàng' })).toBeInTheDocument()
  expect(container.querySelectorAll('a.text-on-primary, button.text-on-primary')).toHaveLength(0)
  expect(screen.getByRole('link', { name: 'Về danh sách chuyến' })).toHaveAttribute('href', '/tai-xe')
}, 15_000)

test("another driver's trip is not shown: the store answers not found", async () => {
  renderDriver('/tai-xe/diem-giao?chuyen=TRIP-009')
  expect(await screen.findByText('Không tải được chuyến', {}, LOAD)).toBeInTheDocument()
  expect(screen.getByText('Không tìm thấy TRIP-009.')).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: 'Về danh sách chuyến' }).map((link) => link.getAttribute('href'))).toStrictEqual(['/tai-xe', '/tai-xe'])
}, 15_000)

test('packages left at the warehouse as damaged are not on the list and a notice says so', async () => {
  const tripId = await loadedTwoCartonTrip(['PKG-002-01'])
  renderDriver(`/tai-xe/diem-giao?chuyen=${tripId}`)
  expect(await screen.findByRole('heading', { level: 1, name: 'Điểm 1 / 3' }, LOAD)).toBeInTheDocument()
  expect(screen.getByText('1 kiện của điểm này hỏng lúc xếp, đã bỏ lại kho: không có trên xe, không cần dỡ.')).toBeInTheDocument()
  expect(screen.getByText('Không có kiện nào của điểm giao này trên xe.')).toBeInTheDocument()
}, 15_000)

test('the driver delivers a trip (FE-6-06): depart, arrive, unload by verification, a stop with nothing on board, a refused package, then the trip summary', async () => {
  const tripId = await loadedTwoCartonTrip()
  const db = getMockDb()
  const tokens = new Map((await db.listTripLabels(tripId)).map((label) => [label.packageInstanceId, label.qrToken]))
  const poolStatus = async (id: string) => (await db.findPackageByQr(tokens.get(id) ?? '')).status
  const { container } = renderDriver(`/tai-xe/diem-giao?chuyen=${tripId}`)
  expect(await screen.findByRole('heading', { level: 1, name: 'Điểm 1 / 3' }, LOAD)).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Kho đã xếp xong. Bấm Xuất phát khi xe rời kho.')
  await userEvent.click(screen.getByRole('button', { name: 'Xuất phát' }))

  // Đang tới điểm 1: chưa bấm "Đã đến" thì chưa dỡ, chưa báo sự cố, chưa hoàn tất được
  const arrive = await screen.findByRole('button', { name: 'Đã đến điểm 1' }, WRITE)
  expect(screen.getByRole('status')).toHaveTextContent('Đang tới điểm 1. Đến nơi thì bấm Đã đến rồi mới dỡ hàng.')
  expect(screen.queryByRole('button', { name: 'Hoàn tất điểm giao' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Đối chiếu kiện dỡ' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Báo sự cố' })).not.toBeInTheDocument()
  expect(await poolStatus('PKG-002-01')).toBe('IN_TRANSIT')
  await userEvent.click(arrive)

  // Điểm 1: PKG-002-01. Chưa dỡ thì chưa hoàn tất được; dỡ bằng đối chiếu (gõ mã của bên gửi)
  const complete = await screen.findByRole('button', { name: 'Hoàn tất điểm giao' }, WRITE)
  expect(screen.getByRole('status')).toHaveTextContent(/^Đã đến điểm 1 lúc \d{2}:\d{2}\.$/)
  expect((await db.getTrip(tripId)).delivery?.stops[0]?.arrivedAt).toBeDefined()
  expect(complete).toBeDisabled()
  expect(screen.getByText('Còn 1 kiện chưa dỡ')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Đối chiếu kiện dỡ' }))
  await typeCode('pkg-002-01')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), WRITE)
  await userEvent.click(await screen.findByRole('button', { name: 'Đã dỡ 1 kiện' }, WRITE))
  const row = container.querySelector('li[data-package-id="PKG-002-01"]') as HTMLElement
  expect(row).toHaveAttribute('data-state', 'unloaded')
  expect(row).toHaveClass('bg-badge-success-bg')
  expect(within(row).getByText('Đã dỡ · gõ mã')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Hoàn tất điểm giao' })).toBeEnabled(), WRITE)
  // Hoàn tất qua hộp hỏi lại: hộp nói điều sẽ ghi, điểm kế tiếp
  await completeStop('Hoàn tất điểm giao', (dialog) => {
    expect(within(dialog).getByText('1 kiện đã dỡ được ghi Đã giao.')).toBeInTheDocument()
    expect(within(dialog).getByText('Tiếp theo: điểm 2 · Kho Bách Hoá Xanh Dĩ An.')).toBeInTheDocument()
  })
  expect(await screen.findByRole('heading', { level: 1, name: 'Điểm 2 / 3' }, WRITE)).toBeInTheDocument()
  expect(await poolStatus('PKG-002-01')).toBe('DELIVERED')

  // Điểm 2 không có kiện nào: vẫn phải đến rồi mới hoàn tất
  await userEvent.click(screen.getByRole('button', { name: 'Đã đến điểm 2' }))
  await completeStop()
  expect(await screen.findByRole('heading', { level: 1, name: 'Điểm 3 / 3' }, WRITE)).toBeInTheDocument()

  // Điểm 3: khách từ chối PKG-001-01; "Khác" mà không ghi chú thì không ghi
  await userEvent.click(screen.getByRole('button', { name: 'Đã đến điểm 3' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Báo sự cố' }, WRITE))
  const dialog = within(screen.getByRole('dialog', { name: 'Báo sự cố tại điểm 3' }))
  expect(dialog.getByRole('combobox', { name: 'Kiện' })).toHaveValue('PKG-001-01')
  await userEvent.click(dialog.getByRole('radio', { name: 'Khác' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Ghi sự cố' }))
  expect(await dialog.findByText('Chọn Khác thì cần ghi chú.')).toBeInTheDocument()
  await userEvent.click(dialog.getByRole('radio', { name: 'Khách từ chối' }))
  await userEvent.type(dialog.getByRole('textbox', { name: 'Ghi chú' }), 'Khách đổi đơn')
  await userEvent.click(dialog.getByRole('button', { name: 'Ghi sự cố' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), WRITE)
  expect(toast.warning).toHaveBeenCalledWith('Đã ghi sự cố cho PKG-001-01', { description: 'Vẫn dỡ và giao cho bên nhận. Bên gửi và bên nhận tự bàn.' })
  const refused = container.querySelector('li[data-package-id="PKG-001-01"]') as HTMLElement
  expect(refused).toHaveAttribute('data-state', 'issue')
  expect(within(refused).getByText('Sự cố: Khách từ chối')).toBeInTheDocument()
  expect(within(refused).queryByText('Hoàn trả — kiện ở lại xe')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Hoàn tất điểm giao' })).toBeDisabled()

  await userEvent.click(screen.getByRole('button', { name: 'Đối chiếu kiện dỡ' }))
  await typeCode('pkg-001-01')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), WRITE)
  await waitFor(() => expect(refused).toHaveAttribute('data-state', 'unloaded'), WRITE)

  await completeStop('Hoàn tất điểm giao', (dialog) => {
    expect(within(dialog).getByText('1 kiện đã dỡ được ghi Đã giao.')).toBeInTheDocument()
    expect(within(dialog).getByText('Đã ghi sự cố cho 1 kiện — vẫn giao cho bên nhận; bên gửi và bên nhận tự bàn.')).toBeInTheDocument()
    expect(within(dialog).getByText('Đây là điểm cuối: hoàn tất là giao xong chuyến.')).toBeInTheDocument()
    expect(within(dialog).queryByText(/được ghi Hoàn trả/)).not.toBeInTheDocument()
  })
  expect(await screen.findByRole('heading', { level: 1, name: 'Tổng kết chuyến' }, WRITE)).toBeInTheDocument()
  expect(screen.getByText(`Đã giao xong chuyến ${tripId}`)).toBeInTheDocument()
  expect(screen.getByText('Số điểm giao').nextSibling).toHaveTextContent('3')
  expect(screen.getByText('Kiện đã giao').nextSibling).toHaveTextContent('2')
  const issues = within(screen.getByRole('region', { name: 'Sự cố' }))
  expect(issues.getByText('Khách từ chối')).toBeInTheDocument()
  expect(issues.getByText('PKG-001-01 · Điểm 3')).toBeInTheDocument()
  expect(issues.getByText('Carton A')).toBeInTheDocument()
  expect(issues.getByText('Khách đổi đơn')).toBeInTheDocument()
  // Nút thoát ở thanh trên và nút chính ở chân màn đều về danh sách
  expect(screen.getAllByRole('link', { name: 'Về danh sách chuyến' }).map((link) => link.getAttribute('href'))).toStrictEqual(['/tai-xe', '/tai-xe'])

  const stored = await getMockDb().getTrip(tripId)
  expect([stored.phase, stored.delivery?.issues.map((issue) => [issue.kind, issue.packageInstanceId, issue.note, issue.reportedBy])]).toStrictEqual([
    'completed', [['refused', 'PKG-001-01', 'Khách đổi đơn', 'US-0004']],
  ])
  // Điểm cuối xong: chuyến Đã giao; kiện có sự cố vẫn Đã giao
  expect([await poolStatus('PKG-002-01'), await poolStatus('PKG-001-01')]).toStrictEqual(['DELIVERED', 'DELIVERED'])
}, 40_000)

test('verification at a stop (FE-6-03, FE-6-04): a package of another stop is explained; a manual confirmation blocks the stop until the dispatcher decides; a typed code unloads', async () => {
  const tripId = await loadedTwoCartonTrip()
  const db = getMockDb()
  const first = renderDriver(`/tai-xe/diem-giao?chuyen=${tripId}`)
  await screen.findByRole('heading', { level: 1, name: 'Điểm 1 / 3' }, LOAD)
  await userEvent.click(screen.getByRole('button', { name: 'Xuất phát' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Đã đến điểm 1' }, WRITE))
  await userEvent.click(await screen.findByRole('button', { name: 'Đối chiếu kiện dỡ' }, WRITE))
  const dialog = within(screen.getByRole('dialog', { name: 'Đối chiếu kiện dỡ tại điểm 1' }))
  expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/Điểm 1: đã dỡ 0 \/ 1 kiện\.$/)

  // Mức 2: gõ mã của bên gửi của kiện điểm 3 — nói kiện thuộc điểm nào, không ghi
  await userEvent.type(dialog.getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' }), 'PKG-001-01')
  await userEvent.click(dialog.getByRole('button', { name: 'Đối chiếu mã' }))
  expect(await dialog.findByRole('alert', {}, WRITE)).toHaveTextContent(
    'Kiện PKG-001-01 (Carton A) thuộc điểm 3 · Siêu thị Co.opmart Biên Hoà, không phải điểm này. Chưa ghi gì — để kiện lại trên xe.',
  )
  expect((await db.getTrip(tripId)).delivery?.stops[0]?.unloadedIds).toStrictEqual([])

  // Mức 3: kiện duy nhất chờ dỡ của điểm được chọn sẵn; tài xế không có nút in lại nhãn
  await userEvent.click(dialog.getByRole('tab', { name: 'Xác nhận tay' }))
  expect(dialog.getByRole('radio', { name: /PKG-002-01/ })).toBeChecked()
  expect(dialog.queryByRole('link', { name: /^In lại nhãn/ })).not.toBeInTheDocument()
  await userEvent.click(dialog.getByRole('radio', { name: 'QR không đọc được' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Gửi xác nhận tay' }))
  // Hết kiện chờ dỡ của điểm: hộp tự đóng
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), WRITE)
  expect(toast.warning).toHaveBeenCalledWith('Đã ghi xác nhận tay PKG-002-01', { description: 'Chờ điều phối viên duyệt trước khi hoàn tất điểm giao.' })
  const row = () => first.container.querySelector('li[data-package-id="PKG-002-01"]') as HTMLElement
  await waitFor(() => expect(row()).toHaveAttribute('data-state', 'unloaded'), WRITE)
  expect(within(row()).getByText('Đã dỡ · xác nhận tay, chờ duyệt')).toBeInTheDocument()

  // Còn xác nhận tay chờ duyệt: chưa hoàn tất điểm được, lý do ngay trên nút
  const complete = screen.getByRole('button', { name: 'Hoàn tất điểm giao' })
  expect(complete).toBeDisabled()
  expect(complete).toHaveAccessibleDescription('Còn 1 xác nhận tay của điểm này chờ điều phối viên duyệt — chưa hoàn tất điểm giao được.')
  first.unmount()

  // Điều phối viên từ chối (VF-001…VF-004 là các lần soạn và xếp ở kho): kiện quay về chưa dỡ, kèm lý do để kiểm lại
  db.restoreSession('US-0001')
  await db.rejectManualConfirmation(tripId, 'VF-005', 'Gọi khách đếm lại số kiện')
  const { container } = renderDriver(`/tai-xe/diem-giao?chuyen=${tripId}`)
  await screen.findByRole('heading', { level: 1, name: 'Điểm 1 / 3' }, LOAD)
  const rejected = container.querySelector('li[data-package-id="PKG-002-01"]') as HTMLElement
  expect(rejected).toHaveAttribute('data-state', 'pending')
  expect(within(rejected).getByRole('alert')).toHaveTextContent('Điều phối viên từ chối xác nhận tay, kiểm lại kiện này. Lý do: Gọi khách đếm lại số kiện')
  expect(screen.getByRole('button', { name: 'Hoàn tất điểm giao' })).toBeDisabled()
  // Không còn xác nhận tay chờ duyệt: lý do trên nút là số kiện còn phải dỡ
  expect(screen.getByRole('button', { name: 'Hoàn tất điểm giao' })).toHaveAccessibleDescription('Còn 1 kiện chưa dỡ')

  // Gõ mã của bên gửi (duy nhất trong chuyến): kiểm như quét, không cần duyệt
  await userEvent.click(screen.getByRole('button', { name: 'Đối chiếu kiện dỡ' }))
  const again = within(screen.getByRole('dialog'))
  await userEvent.type(again.getByRole('textbox', { name: 'Mã QR hoặc mã bên gửi' }), 'pkg-002-01')
  await userEvent.click(again.getByRole('button', { name: 'Đối chiếu mã' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), WRITE)
  await userEvent.click(await screen.findByRole('button', { name: 'Đã dỡ 1 kiện' }, WRITE))
  expect(within(container.querySelector('li[data-package-id="PKG-002-01"]') as HTMLElement).getByText('Đã dỡ · gõ mã')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Hoàn tất điểm giao' })).toBeEnabled(), WRITE)
  const unloading = (await db.getTrip(tripId)).verifications?.filter((entry) => entry.context === 'UNLOADING')
  expect(unloading?.map((entry) => [entry.id, entry.method, entry.manual?.status, entry.by])).toStrictEqual([
    ['VF-005', 'MANUAL', 'MANUAL_REJECTED', 'US-0004'], ['VF-006', 'CODE', undefined, 'US-0004'],
  ])
}, 40_000)

test('reopening a trip in delivery resumes at the first stop not completed', async () => {
  // TRIP-009 (seed): điểm 1 đã xong, đã đến điểm 2 và dỡ được 25/50 kiện bằng quét; tài xế của chuyến là Ngô Văn Bảo (US-0006)
  const { container } = renderDriver('/tai-xe/diem-giao?chuyen=TRIP-009', 'US-0006')
  expect(await screen.findByRole('heading', { level: 1, name: 'Điểm 2 / 3' }, LOAD)).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent(/^Đã đến điểm 2 lúc \d{2}:\d{2}\.$/)
  await userEvent.click(screen.getByRole('button', { name: 'Đã dỡ 25 kiện' }))
  expect(within(container.querySelector('li[data-state="unloaded"]') as HTMLElement).getByText('Đã dỡ · quét QR')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Hoàn tất điểm giao' })).toBeDisabled()
  expect(screen.getByText('Cần dỡ 50 kiện · Đã dỡ 25 · Sự cố 0')).toBeInTheDocument()
  expect(screen.getByText('Còn 25 kiện chưa dỡ')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Về danh sách chuyến' })).toHaveAttribute('href', '/tai-xe')
}, 15_000)

test('a trip still being planned is not previewed: the screen says the warehouse has not staged it and leads back to My trips', async () => {
  // TRIP-013 (seed) của Đặng Hoài Nam (US-0007): Đã lập kế hoạch, phương án đã duyệt lỗi thời — phương án còn đổi nên không xem trước
  renderDriver('/tai-xe/diem-giao?chuyen=TRIP-013', 'US-0007')
  expect(await screen.findByText('Kho chưa soạn hàng chuyến này', {}, LOAD)).toBeInTheDocument()
  expect(screen.getByText('Chuyến TRIP-013 còn đang lập kế hoạch. Khi kho bắt đầu soạn hàng, chuyến hiện ở "Chuyến của tôi".')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { level: 1, name: /^Điểm / })).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Xem vị trí hàng' })).not.toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: 'Về danh sách chuyến' }).map((link) => link.getAttribute('href'))).toStrictEqual(['/tai-xe', '/tai-xe'])
}, 15_000)
