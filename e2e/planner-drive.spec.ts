import type { Locator, Page } from '@playwright/test'
import { expect, PLANNER_ROUTE, test } from './fixtures'
import { driveBar, driveButton, driveStart, waitDrive } from './drive-helpers'
import { waitDemandIdle, waitSceneOpen } from './viewer-helpers'

/**
 * "Chạy giả định" của Planner đi hết một chuyến: bằng nút, chỉ bằng bàn phím, và khi người xem chọn giảm chuyển động. Mọi số trên màn được so với
 * chính các hàm thuần đã tính ra chúng, trên đúng phương án và tuyến của kho mẫu trong tab — không ghi số tay vào đây.
 */
const TRIP_ID = 'TRIP-2026-0914'

type ExpectedStop = { number: number; name: string; panel: string[]; summary: string[] }
type ExpectedTrip = { stops: ExpectedStop[]; total: string[] }

/** Chữ mà bảng số và bảng tổng kết phải hiện, do `src/test/drive-expected.ts` dựng ngay trong trang từ kho đang mở. */
const expectedTrip = (page: Page) => page.evaluate(async ([module, tripId]) => {
  const { expectedDrive } = (await import(module)) as { expectedDrive: (id: string) => Promise<ExpectedTrip> }
  return expectedDrive(tripId)
}, ['/src/test/drive-expected.ts', TRIP_ID] as const)

const panel = (page: Page) => page.locator('[data-drive-body]')
const summary = (page: Page) => page.locator('[data-drive-summary]')

async function expectTexts(target: Locator, texts: readonly string[]) {
  for (const text of texts) await expect.soft(target).toContainText(text)
}

async function openPlanner(page: Page, login: (route: string) => Promise<void>, query = '') {
  await login(`${PLANNER_ROUTE}${query}`)
  await waitSceneOpen(page)
  await expect(driveStart(page)).toBeVisible()
}

test.describe('with motion', () => {
  test.use({ collectConsoleErrors: true })

  test('a whole trip with the buttons: every figure comes from the plan and the route', async ({ page, login, browserErrors }) => {
    test.setTimeout(420_000)
    await openPlanner(page, login)
    const trip = await expectedTrip(page)
    await driveStart(page).click()
    await expect(driveButton(page, 'Dừng')).toBeFocused()

    for (const [index, stop] of trip.stops.entries()) {
      await test.step(`leg to stop ${stop.number}`, async () => {
        await waitDrive(page, { status: 'running', stop: index })
        await driveButton(page, 'Dừng').click()
        await waitDrive(page, { status: 'paused', stop: index })
        await expect(panel(page).locator('[data-drive-computing]')).toHaveCount(0)
        await expect(panel(page)).toContainText(stop.name)
        await expectTexts(panel(page), stop.panel)
        if (index === 0) await waitDemandIdle(page)
        await driveButton(page, 'Chạy tiếp').click()
        if (index < trip.stops.length - 1) await driveButton(page, 'Điểm kế').click()
      })
    }

    // Chặng cuối tự chạy tới hết: mở cửa, dỡ xong là bảng tổng kết.
    await driveButton(page, '×4').click()
    await waitDrive(page, { status: 'finished' })
    await expect(panel(page)).toHaveCount(0)
    for (const stop of trip.stops) await expectTexts(summary(page).locator(`[data-drive-summary-stop="${stop.number}"]`), stop.summary)
    await expectTexts(summary(page).locator('[data-drive-summary-total]'), trip.total)
    await waitDemandIdle(page)

    await expect(driveBar(page).locator(':focus')).toHaveCount(1)
    await driveButton(page, 'Chạy lại').click()
    await waitDrive(page, { status: 'running', stop: 0 })
    await expect(summary(page)).toHaveCount(0)
    await driveButton(page, 'Thoát chạy giả định').click()
    await expect(driveBar(page)).toHaveCount(0)
    await expect(driveStart(page)).toBeFocused()
    await waitDemandIdle(page)
    expect(browserErrors).toEqual([])
  })

  test('the keyboard alone starts, pauses, moves between stops and leaves', async ({ page, login }) => {
    await openPlanner(page, login)
    await driveStart(page).focus()
    await page.keyboard.press('Enter')
    await waitDrive(page, { status: 'running', stop: 0 })
    await page.keyboard.press('Space')
    await waitDrive(page, { status: 'paused', stop: 0 })
    await page.keyboard.press('ArrowRight')
    await waitDrive(page, { status: 'paused', stop: 1 })
    await page.keyboard.press('ArrowRight')
    await waitDrive(page, { stop: 2 })
    await page.keyboard.press('ArrowLeft')
    await waitDrive(page, { stop: 1 })
    await page.keyboard.press('Home')
    await waitDrive(page, { stop: 0 })
    await page.keyboard.press('Space')
    await waitDrive(page, { status: 'running' })
    // Giữ con trỏ ở "Điểm kế" tới hết chuyến: nút khoá lại mà con trỏ không rơi khỏi thanh.
    await driveButton(page, 'Điểm kế').focus()
    for (const stop of [1, 2, 3]) {
      await page.keyboard.press('Enter')
      await waitDrive(page, { stop })
    }
    await page.keyboard.press('Enter')
    await waitDrive(page, { status: 'finished' })
    await expect(driveButton(page, 'Chạy lại')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(driveBar(page)).toHaveCount(0)
    await expect(driveStart(page)).toBeFocused()
    await waitDemandIdle(page)
  })
})

test('reduced motion: two still scenes for each stop, nothing moves in between', async ({ page, login }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openPlanner(page, login)
  const { stops } = await expectedTrip(page)
  await driveStart(page).click()
  await waitDrive(page, { status: 'paused', stop: 0 })
  await expect(driveBar(page).getByRole('group', { name: 'Tốc độ hình' })).toHaveCount(0)

  const seen: string[] = []
  for (let press = 0; press <= stops.length * 2; press++) {
    await waitDemandIdle(page)
    const { driveStatus, drivePhase, driveStop } = (await driveBar(page).evaluate((bar) => ({ ...(bar as HTMLElement).dataset }))) as Record<string, string>
    seen.push(`${driveStop} ${drivePhase}`)
    if (driveStatus === 'finished') break
    await driveButton(page, 'Điểm kế').click()
    await page.waitForFunction((last) => {
      const { drivePhase: phase, driveStop: stop } = document.querySelector<HTMLElement>('[data-drive-bar]')!.dataset
      return `${stop} ${phase}` !== last
    }, seen.at(-1)!)
  }
  expect(seen.slice(0, -1)).toEqual(stops.flatMap((_stop, index) => [`${index} straight`, `${index} settle`]))
  await expect(summary(page)).toBeVisible()
})

/** Khung (trái, trên, phải, dưới) của phần tử đang hiện; phần tử ẩn là `null`. */
const boxOf = (page: Page, selector: string) => page.locator(selector).first().evaluate((element) => {
  const { left, top, right, bottom, width, height } = element.getBoundingClientRect()
  return width && height ? { left, top, right, bottom } : null
})
type Box = NonNullable<Awaited<ReturnType<typeof boxOf>>>
const overlap = (a: Box, b: Box) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5

const SIZES = [[1536, 864], [1366, 768], [1280, 800], [1024, 768], [768, 1024], [390, 844]] as const

/** Không tràn ngang; các mảnh của màn nằm trọn trong khung nhìn và không đè nhau. */
async function expectTidy(page: Page, parts: readonly string[], where: string) {
  const view = page.viewportSize()!
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${where}: page overflow`).toBe(0)
  const boxes: [string, Box][] = []
  for (const selector of parts) {
    const box = await boxOf(page, selector)
    if (!box) continue
    expect.soft(box.left >= 0 && box.top >= 0 && box.right <= view.width + 0.5 && box.bottom <= view.height + 0.5, `${where}: ${selector} inside the screen`).toBe(true)
    for (const [name, other] of boxes) expect.soft(overlap(box, other), `${where}: ${selector} over ${name}`).toBe(false)
    boxes.push([selector, box])
  }
  const clashes = await driveBar(page).evaluate((bar) => {
    const all = [...bar.querySelectorAll('button')].filter((button) => getComputedStyle(button).visibility !== 'hidden').map((button) => button.getBoundingClientRect())
    const frame = bar.getBoundingClientRect()
    const outside = all.filter((box) => box.left < frame.left || box.right > frame.right + 0.5 || box.bottom > frame.bottom + 0.5).length
    const crossing = all.filter((a, at) => all.slice(at + 1).some((b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)).length
    return { outside, crossing }
  })
  expect.soft(clashes, `${where}: buttons of the bar`).toEqual({ outside: 0, crossing: 0 })
}

for (const lang of ['vi', 'en'] as const) {
  test(`${lang}: the panel, the bar and the summary fit from a phone to a desktop`, async ({ page, login }) => {
    test.setTimeout(420_000)
    await openPlanner(page, login)
    if (lang === 'en') {
      // Màn đăng nhập chỉ dò theo chữ tiếng Việt nên đăng nhập xong mới đổi ngôn ngữ; phiên nằm ở sessionStorage của tab.
      await page.goto(`${PLANNER_ROUTE}?lang=en`)
      await waitSceneOpen(page)
    }
    const name = lang === 'vi' ? { start: 'Chạy giả định', pause: 'Dừng', next: 'Điểm kế' } : { start: 'Test drive', pause: 'Pause', next: 'Next stop' }
    await page.getByRole('button', { name: name.start, exact: true }).click()
    await waitDrive(page, { status: 'running', stop: 0 })
    await driveButton(page, name.pause).click()
    await expect(page.locator('[data-drive-computing]')).toHaveCount(0)
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height })
      await expectTidy(page, ['[data-drive-panel]', '[data-drive-note]', '[data-drive-bar]'], `${width} px on the road`)
    }
    await page.setViewportSize({ width: 1536, height: 864 })
    while (await driveButton(page, name.next).isEnabled()) await driveButton(page, name.next).click()
    await waitDrive(page, { status: 'finished' })
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height })
      await expectTidy(page, ['[data-drive-summary]', '[data-drive-bar]'], `${width} px summary`)
      expect.soft(await summary(page).evaluate((box) => box.scrollWidth - box.clientWidth), `${width} px: the summary does not scroll sideways`).toBe(0)
    }
  })
}
