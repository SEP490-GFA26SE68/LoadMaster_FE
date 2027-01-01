import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { MOCK_DB } from './spec-flow-helpers'
import { unloadStopInStore } from './operations-helpers'

/**
 * Sân kho `/san-kho`: mở một cửa từ hình, quay ra bằng nút, Esc và nút Back của trình duyệt, đi bằng bàn phím; hình đổi theo chuyến (sân, soi
 * phương án, xe trên đường); người chọn giảm chuyển động thấy trạng thái cuối; ảnh hỏng thì bản chữ vẫn dùng được. Hôm nay của seed: chuyến chính
 * đã có ba phương án, `TRIP-009` đang đứng ở điểm 2, hai chuyến đang ở kho.
 *
 * Chờ bằng `expect` chứ không `page.waitForFunction`: hình có vòng lặp vẽ nên chờ dò liên tục trong trang làm trình duyệt không giao diện kiệt sức.
 */
test.use({ collectConsoleErrors: true })

const PLANNED = 'TRIP-2026-0914'
const RUNNING = 'TRIP-009'

const yard = (page: Page) => page.locator('.yard-window')
const door = (page: Page, code: string) => page.locator(`[data-dock-origin=scene] [data-dock-bay="${code}"]`)
const row = (page: Page, code: string) => page.locator(`[data-dock-origin=board] [data-dock-bay="${code}"]`)
const back = (page: Page) => page.getByRole('button', { name: 'Về sân kho', exact: true })
const title = (page: Page) => page.locator('#dock-focus-title')
const tripOnUrl = (page: Page) => new URL(page.url()).searchParams.get('chuyen')

/** Lượt mở màn đã xong: đèn sáng đủ, cửa nhận bấm. */
const yardIsLit = (page: Page) => expect(yard(page)).toHaveAttribute('data-phase', 'lit', { timeout: 40_000 })

const overflow = (page: Page) =>
  page.evaluate(() => {
    const area = document.querySelector('.dock-area')!
    return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, area: area.scrollWidth - area.clientWidth }
  })

/** Lớp và ánh sáng của từng ảnh cảnh đường trang đã xin, ghi từ lúc gọi. Vite dev còn xin module `?import` chỉ chứa địa chỉ: không phải ảnh. */
function roadPicturesOf(page: Page) {
  const layers = new Set<string>()
  const lights = new Set<string>()
  page.on('request', (request) => {
    const [, layer, light] = /\/dock-yard\/road-([a-z]+)-(day|gold|night)\b/.exec(request.url()) ?? []
    if (layer === undefined || light === undefined || request.resourceType() !== 'image') return
    layers.add(layer)
    lights.add(light)
  })
  return { layers, lights }
}

test('opens a door from the picture and returns with the button, Esc and the browser Back, focus on the same door', async ({ page, login, browserErrors }) => {
  await login('/san-kho')
  await yardIsLit(page)

  await door(page, PLANNED).click()
  await expect(title(page)).toBeFocused()
  expect(tripOnUrl(page)).toBe(PLANNED)
  // Đúng một nút chính: việc tiếp theo của chuyến
  await expect(page.locator('.dock-next').getByRole('link')).not.toHaveCount(0)
  await expect(page.getByRole('slider', { name: 'Vạch soi thùng xe', exact: true })).toBeVisible()

  await back(page).click()
  await expect(door(page, PLANNED)).toBeFocused()
  expect(tripOnUrl(page)).toBeNull()

  await door(page, RUNNING).click()
  await expect(title(page)).toBeFocused()
  await page.goBack()
  await expect(door(page, RUNNING)).toBeFocused()
  await page.goForward()
  await expect(title(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(door(page, RUNNING)).toBeFocused()

  // Mở từ bảng chữ thì quay về đúng dòng đó, không nhảy lên hình
  await row(page, PLANNED).click()
  await expect(title(page)).toBeFocused()
  await back(page).click()
  await expect(row(page, PLANNED)).toBeFocused()
  expect(browserErrors).toStrictEqual([])
})

test('walks the doors with the arrow keys and opens one with Enter', async ({ page, login, browserErrors }) => {
  await login('/san-kho')
  await yardIsLit(page)
  const doors = page.locator('[data-dock-origin=scene] [data-dock-bay]')
  await expect(doors).toHaveCount(4)

  await doors.first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(doors.nth(1)).toBeFocused()
  await page.keyboard.press('End')
  await expect(doors.last()).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(doors.last()).toBeFocused()
  await page.keyboard.press('Home')
  await expect(doors.first()).toBeFocused()

  const code = await doors.first().getAttribute('data-dock-bay')
  await page.keyboard.press('Enter')
  await expect(title(page)).toBeFocused()
  expect(tripOnUrl(page)).toBe(code)
  await page.keyboard.press('Escape')
  await expect(doors.first()).toBeFocused()
  expect(browserErrors).toStrictEqual([])
})

test('the stop button freezes the looping motion, and the scenery loads only with the road scene, in one light', async ({ page, login, browserErrors }) => {
  const pictures = roadPicturesOf(page)
  await login('/san-kho')
  await yardIsLit(page)
  // Dải đường dưới sân chỉ cần trời, đồi, ruộng, mặt đường và xe; nhà máy và dãy núi xa là của cảnh đường
  expect([...pictures.layers].filter((layer) => layer === 'houses' || layer === 'ridge')).toStrictEqual([])

  await expect(yard(page)).toHaveAttribute('data-running', 'true')
  await page.getByRole('button', { name: 'Dừng chuyển động', exact: true }).click()
  await expect(yard(page)).not.toHaveAttribute('data-running')
  await page.getByRole('button', { name: 'Cho chuyển động tiếp', exact: true }).click()
  await expect(yard(page)).toHaveAttribute('data-running', 'true')

  await door(page, RUNNING).click()
  await expect(page.locator('.road')).toBeVisible({ timeout: 40_000 })
  expect([...pictures.layers]).toEqual(expect.arrayContaining(['houses', 'ridge']))
  expect(pictures.lights.size).toBe(1)
  expect(browserErrors).toStrictEqual([])
})

test('a truck waiting at a stop says so everywhere; it drives on once the driver completes the stop', async ({ page, login, browserErrors }) => {
  await login(`/san-kho?chuyen=${RUNNING}`)
  await expect(page.locator('.road')).toBeVisible({ timeout: 40_000 })
  await expect(page.locator('.dock-next')).toContainText('Xe đang ở điểm 2, chờ tài xế hoàn tất điểm giao.')
  await expect(page.locator('.road-now')).toContainText(/Đang ở Điểm 2 · .+ từ \d{2}:\d{2}/)
  // Xe đứng yên: không có gì chạy nên không có nút dừng
  await expect(page.locator('.road').getByRole('button', { name: 'Dừng chuyển động', exact: true })).toHaveCount(0)

  await unloadStopInStore(page, RUNNING, 2)
  await page.evaluate(async ({ db, trip }) => {
    const { getMockDb } = (await import(db)) as typeof import('@/lib/mock-db')
    await getMockDb().completeStop(trip, 2)
  }, { db: MOCK_DB, trip: RUNNING })
  await expect(page.locator('.dock-next')).toContainText('Xe đang trên đường giao hàng.', { timeout: 60_000 })
  await expect(page.locator('.road-now')).toContainText(/Đang tới Điểm 3/)

  await page.locator('.road').getByRole('button', { name: 'Dừng chuyển động', exact: true }).click()
  await expect(yard(page)).not.toHaveAttribute('data-running')
  // Tua về đầu ngày chỉ nói mốc giờ, không đoán xe ở đâu lúc đó
  await page.getByRole('slider', { name: 'Giờ trên đường', exact: true }).focus()
  await page.keyboard.press('Home')
  await expect(page.locator('.road-now')).not.toContainText('Đang tới')
  await page.getByRole('button', { name: 'Hiện tại', exact: true }).click()
  await expect(page.locator('.road-now')).toContainText(/Đang tới Điểm 3/)
  expect(browserErrors).toStrictEqual([])
})

test('with reduced motion every scene is already in its final state', async ({ page, login, browserErrors }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await login('/san-kho')
  await yardIsLit(page)
  await expect(yard(page)).not.toHaveAttribute('data-running')
  await expect(page.getByRole('button', { name: 'Dừng chuyển động', exact: true })).toHaveCount(0)

  await door(page, PLANNED).click()
  await expect(title(page)).toBeFocused()
  await expect(page.getByRole('slider', { name: 'Vạch soi thùng xe', exact: true })).toBeVisible()
  await back(page).click()
  await expect(door(page, PLANNED)).toBeFocused()
  await door(page, RUNNING).click()
  await expect(page.locator('.road')).toBeVisible({ timeout: 40_000 })
  expect(browserErrors).toStrictEqual([])
})

test.describe('when the pictures cannot load', () => {
  // Ảnh bị chặn có chủ ý nên trình duyệt ghi lỗi tải: chỉ gom lỗi của trang
  test.use({ collectConsoleErrors: false })

  test('the page still works from its text', async ({ page, login, browserErrors }) => {
    await page.route(/\/assets\/dock-yard\/.+\.webp/, (route) => route.abort())
    await login('/san-kho')
    await expect(row(page, PLANNED)).toBeVisible()
    await expect(yard(page)).toHaveCount(0, { timeout: 40_000 })
    await row(page, PLANNED).click()
    await expect(title(page)).toBeFocused()
    await expect(page.getByText(/^Phương án [ABC]$/)).toHaveCount(3)
    await expect(page.locator('.dock-next').getByRole('link')).not.toHaveCount(0)
    await back(page).click()
    await expect(row(page, PLANNED)).toBeFocused()
    expect(browserErrors).toStrictEqual([])
  })
})

test('the page is for dispatchers and company managers only', async ({ page, login }) => {
  await login('/san-kho', 'warehouse')
  await expect(page.getByRole('heading', { name: 'Không có quyền truy cập', exact: true })).toBeVisible()
  await expect(page.locator('.dock-area')).toHaveCount(0)
})

for (const [width, height] of [[1440, 900], [1366, 768], [1024, 768]] as const) {
  test(`nothing scrolls sideways at ${width} px`, async ({ page, login, browserErrors }) => {
    await page.setViewportSize({ width, height })
    await login('/san-kho')
    await expectNoSideScroll(page)
    expect(browserErrors).toStrictEqual([])
  })
}

test('nothing scrolls sideways on a phone, and the touch targets are 56 px @phone', async ({ page, login, browserErrors }) => {
  await login('/san-kho')
  await expectNoSideScroll(page)
  const box = (await back(page).boundingBox())!
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(56)
  expect(browserErrors).toStrictEqual([])
})

/** Ba cảnh: sân, soi phương án, xe trên đường (để lại cảnh cuối đang mở). */
async function expectNoSideScroll(page: Page) {
  const none = { page: 0, area: 0 }
  await yardIsLit(page)
  expect.soft(await overflow(page), 'yard').toStrictEqual(none)
  await row(page, PLANNED).click()
  await expect(page.getByRole('slider', { name: 'Vạch soi thùng xe', exact: true })).toBeVisible()
  expect.soft(await overflow(page), 'plans').toStrictEqual(none)
  await back(page).click()
  await row(page, RUNNING).click()
  await expect(page.locator('.road')).toBeVisible({ timeout: 40_000 })
  expect.soft(await overflow(page), 'road').toStrictEqual(none)
}
