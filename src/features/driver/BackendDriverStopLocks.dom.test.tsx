import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { beforeEach, expect, test, vi } from 'vitest'
import { renderDriver } from './driver-test-utils'

vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() } }))
vi.mock('@/lib/backend-config', () => ({
  backendConfig: { authSource: 'mock', apiUrl: 'http://be.test', features: new Set(['driver']), keycloak: { url: '', realm: '', clientId: '' } },
  usesBackend: (feature: string) => feature === 'driver',
}))

/**
 * Ghim điều kiện nghiệp vụ của màn điểm giao nối máy chủ: bấm hai lần chỉ gửi một, ghi xong đọc lại từ máy chủ, còn kiện chưa dỡ thì
 * không hoàn tất, xác nhận tay bị từ chối đưa kiện về chưa dỡ, ghi lỗi thì không đổi gì trên màn. Bố cục đổi thì các điều này giữ nguyên.
 */
type Reply = { readonly status?: number; readonly body: unknown }
const ok = (data: unknown): Reply => ({ body: { success: true, message: 'ok', data } })
const TRIP = { tripId: 1, tripCode: 'TRIP-20261017-94EE14F0', vehicleLicensePlate: '51C-284.19', stopCount: 3, departureTime: '2026-10-17T13:37:59', status: 'IN_TRANSIT' }

let routes: Record<string, () => Reply> = {}
let calls: string[] = []
let bodies: unknown[] = []
let arrivedAt: string | null
let unloaded: Set<number>
let manual: Record<string, unknown>

beforeEach(() => {
  calls = []
  bodies = []
  arrivedAt = '2026-10-17T14:20:00'
  unloaded = new Set()
  manual = {}
  routes = {
    'GET /api/users/me': () => ok({ id: 9 }),
    'GET /api/driver/trips': () => ok([TRIP]),
    'GET /api/driver/trips/1/current-stop': () => ok({
      stopId: 2, stopSequence: 2, stopName: 'Kho Bách Hoá Xanh Dĩ An', address: '215 Quốc lộ 1K, Dĩ An', status: arrivedAt ? 'ARRIVED' : 'PENDING', actualArrival: arrivedAt,
      packages: [
        { packageId: 11, packageName: 'Thùng dầu ăn 12 chai', trackingBarcode: 'LB-PK-0007', weight: 12, unloadOrder: 1, unloaded: unloaded.has(11), ...manual },
        { packageId: 12, packageName: 'Thùng nước mắm 6 chai', trackingBarcode: 'LB-PK-0008', weight: 9.5, unloadOrder: 2, unloaded: unloaded.has(12) },
      ],
    }),
  }
  vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
    const key = `${init.method ?? 'GET'} ${new URL(input).pathname}`
    calls.push(key)
    if (init.method === 'POST') bodies.push(typeof init.body === 'string' ? JSON.parse(init.body) : undefined)
    // Máy chủ trả lời sau một nhịp: đủ để cú bấm thứ hai rơi vào lúc đang ghi
    if (init.method === 'POST') await new Promise((resolve) => { setTimeout(resolve, 40) })
    const reply = routes[key]?.() ?? { status: 500, body: { success: false, message: 'không có route giả' } }
    return { ok: (reply.status ?? 200) < 400, status: reply.status ?? 200, text: () => Promise.resolve(JSON.stringify(reply.body)) }
  })
  return () => vi.unstubAllGlobals()
})

// Hai cú bấm cách nhau 20 ms như bấm đúp thật; hai cú trong cùng một nhịp là `clickTwiceAtOnce`
const person = userEvent.setup({ delay: 20 })
/** Hai cú bấm trước khi màn kịp vẽ lại nút mờ. */
const clickTwiceAtOnce = (button: HTMLElement) => act(() => { button.click(); button.click() })
const posts = () => calls.filter((call) => call.startsWith('POST'))
const row = (container: HTMLElement, id: number) => container.querySelector(`li[data-package-id="${id}"]`) as HTMLElement

test('"Đã đến" bấm hai lần chỉ gửi một, rồi đọc lại điểm từ máy chủ', async () => {
  arrivedAt = null
  routes['POST /api/driver/stops/2/arrive'] = () => {
    arrivedAt = '2026-10-17T14:20:00'
    return ok({ stopId: 2, tripId: 1, stopSequence: 2, stopName: 'x', status: 'ARRIVED', actualArrival: arrivedAt })
  }
  renderDriver('/tai-xe/diem-giao?chuyen=1')
  await person.dblClick(await screen.findByRole('button', { name: 'Đã đến điểm 2' }))
  expect(await screen.findByText(/Đã đến điểm 2 lúc 14:20/)).toBeInTheDocument()
  expect(posts()).toStrictEqual(['POST /api/driver/stops/2/arrive'])
  expect(calls.lastIndexOf('GET /api/driver/trips/1/current-stop')).toBeGreaterThan(calls.indexOf('POST /api/driver/stops/2/arrive'))
})

test('còn kiện chưa dỡ thì nút hoàn tất mờ; đủ kiện mới mở hộp hỏi lại, bấm "Hoàn tất" hai lần chỉ gửi một', async () => {
  unloaded = new Set([11])
  routes['POST /api/driver/packages/12/unload'] = () => { unloaded.add(12); return ok({ packageId: 12, remainingPackagesCount: 0 }) }
  routes['POST /api/driver/stops/2/complete'] = () => ok({ stopId: 2, tripCompleted: false, nextStopId: 3 })
  renderDriver('/tai-xe/diem-giao?chuyen=1')
  const complete = await screen.findByRole('button', { name: 'Hoàn tất điểm giao' })
  expect(complete).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Đối chiếu kiện dỡ' }))
  const dialog = within(await screen.findByRole('dialog'))
  await userEvent.type(dialog.getByRole('textbox', { name: 'Mã kiện' }), 'LB-PK-0008')
  await userEvent.click(dialog.getByRole('button', { name: 'Đối chiếu mã' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(complete).toBeEnabled())
  await userEvent.click(complete)
  const confirm = within(await screen.findByRole('dialog')).getByRole('button', { name: 'Hoàn tất' })
  await person.dblClick(confirm)
  await waitFor(() => expect(posts()).toContain('POST /api/driver/stops/2/complete'))
  await new Promise((resolve) => { setTimeout(resolve, 150) })
  expect(posts()).toStrictEqual(['POST /api/driver/packages/12/unload', 'POST /api/driver/stops/2/complete'])
}, 15_000)

test('điều phối viên từ chối xác nhận tay: kiện về chưa dỡ kèm lý do, chưa hoàn tất được', async () => {
  unloaded = new Set([12])
  manual = { manualStatus: 'REJECTED', manualReason: 'QR_UNREADABLE', manualRejectReason: 'Gọi khách đếm lại số kiện' }
  const { container } = renderDriver('/tai-xe/diem-giao?chuyen=1')
  await screen.findByRole('button', { name: 'Đối chiếu kiện dỡ' })
  expect(row(container, 11)).toHaveAttribute('data-state', 'pending')
  expect(within(row(container, 11)).getByRole('alert')).toHaveTextContent('Điều phối viên từ chối xác nhận tay, kiểm lại kiện này. Lý do: Gọi khách đếm lại số kiện')
  expect(screen.getByRole('button', { name: 'Hoàn tất điểm giao' })).toBeDisabled()
})

test('máy chủ từ chối một lần dỡ: hộp nói lỗi, kiện vẫn chưa dỡ, không tự gửi lại', async () => {
  routes['POST /api/driver/packages/11/unload'] = () => ({ status: 500, body: { success: false, message: 'x' } })
  const { container } = renderDriver('/tai-xe/diem-giao?chuyen=1')
  await userEvent.click(await screen.findByRole('button', { name: 'Đối chiếu kiện dỡ' }))
  const dialog = within(await screen.findByRole('dialog'))
  await userEvent.type(dialog.getByRole('textbox', { name: 'Mã kiện' }), 'LB-PK-0007')
  await userEvent.click(dialog.getByRole('button', { name: 'Đối chiếu mã' }))
  expect(await dialog.findByRole('alert')).toBeInTheDocument()
  expect(posts()).toStrictEqual(['POST /api/driver/packages/11/unload'])
  expect(bodies).toStrictEqual([{ method: 'CODE' }])
  expect(row(container, 11)).toHaveAttribute('data-state', 'pending')
  expect(screen.getByText('Cần dỡ 2 kiện · Đã dỡ 0 · Sự cố 0')).toBeInTheDocument()
})

test('"Dỡ cả điểm": một nhãn đúng gửi lần lượt từng kiện chưa dỡ, mỗi kiện một lần, rồi hộp tự đóng', async () => {
  unloaded = new Set()
  for (const id of [11, 12]) routes[`POST /api/driver/packages/${id}/unload`] = () => { unloaded.add(id); return ok({ packageId: id }) }
  renderDriver('/tai-xe/diem-giao?chuyen=1')
  await userEvent.click(await screen.findByRole('button', { name: 'Dỡ cả điểm' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'Dỡ hết kiện tại điểm 2' }))
  await userEvent.type(dialog.getByRole('textbox', { name: 'Mã kiện' }), 'LB-PK-0008')
  await person.dblClick(dialog.getByRole('button', { name: 'Đối chiếu mã' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(posts()).toStrictEqual(['POST /api/driver/packages/11/unload', 'POST /api/driver/packages/12/unload'])
  expect(bodies).toStrictEqual([{ method: 'CODE' }, { method: 'CODE' }])
  expect(calls.lastIndexOf('GET /api/driver/trips/1/current-stop')).toBeGreaterThan(calls.lastIndexOf('POST /api/driver/packages/12/unload'))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Hoàn tất điểm giao' })).toBeEnabled())
}, 15_000)

test('hai cú bấm "Hoàn tất" cùng một nhịp chỉ gửi một; máy chủ lỗi thì bấm lại gửi lần nữa', async () => {
  unloaded = new Set([11, 12])
  let fail = true
  routes['POST /api/driver/stops/2/complete'] = () => fail ? { status: 500, body: { success: false, message: 'x' } } : ok({ stopId: 2, tripCompleted: false, nextStopId: 3 })
  renderDriver('/tai-xe/diem-giao?chuyen=1')
  await userEvent.click(await screen.findByRole('button', { name: 'Hoàn tất điểm giao' }))
  const confirm = within(await screen.findByRole('dialog')).getByRole('button', { name: 'Hoàn tất' })
  clickTwiceAtOnce(confirm)
  await waitFor(() => expect(toast.error).toHaveBeenCalled())
  await waitFor(() => expect(confirm).toBeEnabled())
  expect(posts()).toStrictEqual(['POST /api/driver/stops/2/complete'])
  fail = false
  await userEvent.click(confirm)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(posts()).toHaveLength(2)
}, 15_000)

test('hai cú bấm "Dỡ cả điểm" cùng một nhịp gửi mỗi kiện một lần; máy chủ lỗi thì bấm lại gửi lần nữa', async () => {
  let fail = true
  for (const id of [11, 12]) {
    routes[`POST /api/driver/packages/${id}/unload`] = () => {
      if (fail) return { status: 500, body: { success: false, message: 'x' } }
      unloaded.add(id)
      return ok({ packageId: id })
    }
  }
  renderDriver('/tai-xe/diem-giao?chuyen=1')
  await userEvent.click(await screen.findByRole('button', { name: 'Dỡ cả điểm' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'Dỡ hết kiện tại điểm 2' }))
  const field = dialog.getByRole('textbox', { name: 'Mã kiện' })
  const submit = dialog.getByRole('button', { name: 'Đối chiếu mã' })
  await userEvent.type(field, 'LB-PK-0008')
  clickTwiceAtOnce(submit)
  expect(await dialog.findByRole('alert')).toBeInTheDocument()
  await waitFor(() => expect(submit).toBeEnabled())
  expect(posts()).toStrictEqual(['POST /api/driver/packages/11/unload'])
  fail = false
  await userEvent.clear(field)
  await userEvent.type(field, 'LB-PK-0008')
  await userEvent.click(submit)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(posts().slice(1)).toStrictEqual(['POST /api/driver/packages/11/unload', 'POST /api/driver/packages/12/unload'])
}, 15_000)

/** Bấm hai lần cùng nhịp khi máy chủ lỗi: đúng một lượt gửi, rồi bấm lại gửi thêm đúng một lượt. */
async function expectSentOnceThenRetry(button: HTMLElement, path: string, beforeRetry?: () => Promise<void>) {
  clickTwiceAtOnce(button)
  await waitFor(() => expect(posts().length).toBeGreaterThan(0))
  await new Promise((resolve) => { setTimeout(resolve, 150) })
  expect(posts()).toStrictEqual([path])
  await beforeRetry?.()
  await waitFor(() => expect(button).toBeEnabled())
  await userEvent.click(button)
  await waitFor(() => expect(posts()).toStrictEqual([path, path]))
}

test('hai cú bấm "Đã đến" cùng một nhịp chỉ gửi một; lỗi thì bấm lại được', async () => {
  arrivedAt = null
  renderDriver('/tai-xe/diem-giao?chuyen=1')
  await expectSentOnceThenRetry(await screen.findByRole('button', { name: 'Đã đến điểm 2' }), 'POST /api/driver/stops/2/arrive')
}, 15_000)

test('hai cú bấm "Đối chiếu mã" của một kiện cùng một nhịp chỉ gửi một; lỗi thì bấm lại được', async () => {
  renderDriver('/tai-xe/diem-giao?chuyen=1')
  await userEvent.click(await screen.findByRole('button', { name: 'Đối chiếu kiện dỡ' }))
  const dialog = within(await screen.findByRole('dialog'))
  const field = dialog.getByRole<HTMLInputElement>('textbox', { name: 'Mã kiện' })
  await userEvent.type(field, 'LB-PK-0007')
  await expectSentOnceThenRetry(dialog.getByRole('button', { name: 'Đối chiếu mã' }), 'POST /api/driver/packages/11/unload', async () => {
    if (field.value === '') await userEvent.type(field, 'LB-PK-0007')
  })
}, 15_000)

test('hai cú bấm "Gửi xác nhận tay" cùng một nhịp chỉ gửi một; lỗi thì bấm lại được', async () => {
  renderDriver('/tai-xe/diem-giao?chuyen=1')
  await userEvent.click(await screen.findByRole('button', { name: 'Đối chiếu kiện dỡ' }))
  const dialog = within(await screen.findByRole('dialog'))
  await userEvent.click(dialog.getByRole('tab', { name: 'Xác nhận tay' }))
  await userEvent.click(dialog.getByRole('radio', { name: /LB-PK-0007/ }))
  await userEvent.click(dialog.getByRole('radio', { name: 'QR không đọc được' }))
  await expectSentOnceThenRetry(dialog.getByRole('button', { name: 'Gửi xác nhận tay' }), 'POST /api/driver/packages/11/manual-unload')
}, 15_000)

test('hai cú bấm "Báo sự cố" của kiện cùng một nhịp chỉ gửi một; lỗi thì bấm lại được', async () => {
  renderDriver('/tai-xe/diem-giao?chuyen=1')
  await userEvent.click(await screen.findByRole('button', { name: 'Báo sự cố' }))
  const dialog = within(await screen.findByRole('dialog'))
  await userEvent.click(dialog.getAllByRole('radio')[0]!)
  await expectSentOnceThenRetry(dialog.getByRole('button', { name: 'Ghi sự cố' }), 'POST /api/driver/packages/11/issues')
}, 15_000)

test('hai cú bấm "Xuất phát" cùng một nhịp chỉ gửi một; lỗi thì bấm lại được', async () => {
  routes['GET /api/driver/trips'] = () => ok([{ ...TRIP, status: 'LOADING', loadingCompleted: true }])
  renderDriver('/tai-xe')
  await expectSentOnceThenRetry(await screen.findByRole('button', { name: 'Xuất phát' }), 'POST /api/driver/trips/1/start')
}, 15_000)
