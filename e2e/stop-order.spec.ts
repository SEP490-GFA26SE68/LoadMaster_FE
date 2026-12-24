import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { confirmStopOrder, MOCK_DB, optimizeAndCompare, overflowingText, stopOrderPanel } from './spec-flow-helpers'

/**
 * Chọn thứ tự điểm giao ở Chi tiết chuyến mà **không tối ưu tuyến**, trên trình duyệt thật. Chuyến `TRIP-014` của seed còn Nháp, đủ mọi
 * điều kiện tối ưu xếp hàng trừ thứ tự điểm giao; điểm Tân An chưa có toạ độ nên chuyến không tính được tuyến — đúng ca trước đây không
 * đi tiếp được. Kéo thả bằng bàn phím (dnd-kit cần kích thước thật của phần tử) cũng kiểm ở đây, không kiểm ở test DOM.
 */
test.use({ collectConsoleErrors: true })

const TRIP = 'TRIP-014'
const TAN_AN = 'Điện máy Xanh Tân An'
const DI_AN = 'Kho Bách Hoá Xanh Dĩ An'

/** Thứ tự đang lưu trong kho của trang, và chuyến có tuyến hay chưa. */
function savedOrder(page: Page) {
  return page.evaluate(async ({ url, id }) => {
    const { getMockDb } = (await import(url)) as { getMockDb: () => { getTrip: (tripId: string) => Promise<{ stops: { id: string; name: string }[]; stopOrder?: { stopIds: string[] }; routePlan?: unknown }> } }
    const trip = await getMockDb().getTrip(id)
    return {
      names: trip.stops.map((stop) => stop.name),
      confirmed: trip.stopOrder?.stopIds.join() === trip.stops.map((stop) => stop.id).join(),
      hasRoute: trip.routePlan !== undefined,
    }
  }, { url: MOCK_DB, id: TRIP })
}

test('a draft trip is packed after the dispatcher keeps the entered order, without optimizing the route', async ({ page, login, browserErrors }) => {
  await login(`/chuyen/${TRIP}`, 'dispatcher')
  const header = page.locator('header')
  const order = stopOrderPanel(page)
  const route = page.getByRole('region', { name: 'Sơ đồ tuyến' })
  await expect(header.getByText('Nháp', { exact: true })).toBeVisible()
  await expect(order.getByText('Chưa chốt', { exact: true })).toBeVisible()
  await expect(order.getByRole('list', { name: 'Ba cách chọn thứ tự điểm giao' }).getByRole('listitem')).toHaveCount(3)
  const checks = page.getByRole('region', { name: 'Kiểm tra trước khi tối ưu' })
  await expect(checks).toContainText('Chưa chốt thứ tự điểm giao. Bấm "Chốt thứ tự" ở sơ đồ tuyến')

  // Giữ thứ tự đã nhập, chỉ bằng bàn phím
  await order.getByRole('button', { name: 'Chốt thứ tự', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(header.getByText('Đã lập kế hoạch', { exact: true })).toBeVisible()
  await expect(order.getByText('Đã chốt', { exact: true })).toBeVisible()
  await expect(checks).toContainText('Đã chốt thứ tự điểm giao (2 điểm)')
  // Không có tuyến thì nói vì sao và làm gì tiếp, không vẽ giờ đến hay quãng đường
  await expect(order).toContainText(`Điểm chưa có toạ độ: ${TAN_AN}.`)
  await expect(order).toContainText('Thứ tự giao đã lưu nên vẫn tối ưu xếp hàng được.')
  await expect(route.getByText(/Dự kiến đến/)).toHaveCount(0)
  await expect(route.getByText(/\d km/)).toHaveCount(0)
  expect(await savedOrder(page)).toStrictEqual({ names: [TAN_AN, DI_AN], confirmed: true, hasRoute: false })
  expect(await overflowingText(page)).toStrictEqual([])

  // Tối ưu xếp hàng chạy được ngay; chuyến vẫn không có tuyến
  await page.getByRole('link', { name: 'Chạy tối ưu', exact: true }).click()
  await optimizeAndCompare(page)
  expect(await savedOrder(page)).toStrictEqual({ names: [TAN_AN, DI_AN], confirmed: true, hasRoute: false })
  expect(browserErrors).toStrictEqual([])
})

test('the dispatcher drags a stop with the keyboard, puts the order back, drags again and confirms the new order', async ({ page, login, browserErrors }) => {
  await login(`/chuyen/${TRIP}`, 'dispatcher')
  const order = stopOrderPanel(page)
  const route = page.getByRole('region', { name: 'Sơ đồ tuyến' })
  const stops = route.getByRole('button', { name: /^Lọc kiện theo điểm/ })
  await expect(stops).toHaveText([new RegExp(TAN_AN), new RegExp(DI_AN)])

  await dragRight(page, TAN_AN)
  await expect(stops).toHaveText([new RegExp(DI_AN), new RegExp(TAN_AN)])
  await expect(order.getByText('Chưa lưu', { exact: true })).toBeVisible()
  await expect(order).toContainText('Thứ tự mới chưa lưu.')
  // Chưa chốt thì kho chưa có gì mới, và trả về được thứ tự cũ
  expect((await savedOrder(page)).names).toStrictEqual([TAN_AN, DI_AN])
  await order.getByRole('button', { name: 'Trả về thứ tự cũ', exact: true }).click()
  await expect(stops).toHaveText([new RegExp(TAN_AN), new RegExp(DI_AN)])
  await expect(order.getByText('Chưa chốt', { exact: true })).toBeVisible()

  await dragRight(page, TAN_AN)
  await expect(stops).toHaveText([new RegExp(DI_AN), new RegExp(TAN_AN)])
  await confirmStopOrder(page)
  await expect(page.locator('header').getByText('Đã lập kế hoạch', { exact: true })).toBeVisible()
  expect(await savedOrder(page)).toStrictEqual({ names: [DI_AN, TAN_AN], confirmed: true, hasRoute: false })
  expect(browserErrors).toStrictEqual([])
})

/** Nhấc điểm bằng Space, đưa sang phải một chỗ, thả bằng Space. */
async function dragRight(page: Page, name: string) {
  const handle = page.getByRole('button', { name: `Kéo để đổi thứ tự ${name}`, exact: true })
  await handle.focus()
  await page.keyboard.press('Space')
  // dnd-kit báo đang nhấc bằng `aria-pressed`; chờ nó rồi mới bấm mũi tên, và chờ thẻ dời chỗ rồi mới thả
  await expect(handle).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(300)
  await page.keyboard.press('Space')
}
