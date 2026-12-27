import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

/** Bề rộng nội dung so với khung và chiều cao trang so với khung. */
const overflow = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement
    return { x: root.scrollWidth - root.clientWidth, y: root.scrollHeight - root.clientHeight }
  })

const videoPaused = (page: Page) => page.locator('video').evaluate((video) => (video as HTMLVideoElement).paused)

test('login: the yard video plays, and its button stops it until it is pressed again (WCAG 2.2.2)', async ({ page, browserErrors }) => {
  await page.goto('/dang-nhap')
  await expect.poll(() => videoPaused(page)).toBe(false)

  await page.getByRole('button', { name: 'Tạm dừng cảnh kho' }).focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => videoPaused(page)).toBe(true)

  await page.getByRole('button', { name: 'Cho cảnh kho chạy tiếp' }).press('Enter')
  await expect.poll(() => videoPaused(page)).toBe(false)
  expect(browserErrors).toEqual([])
})

test('login: reduced motion shows the still picture and never downloads the video', async ({ page }) => {
  const videos: string[] = []
  page.on('request', (request) => {
    // Dev server trả thêm module `kho.webm?import` chỉ chứa đường dẫn; tệp video thật là yêu cầu loại `media`
    if (request.resourceType() === 'media') videos.push(request.url())
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/dang-nhap')
  await expect(page.getByRole('heading', { level: 1, name: 'Đăng nhập' })).toBeVisible()
  await expect(page.locator('video')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /cảnh kho/ })).toHaveCount(0)
  expect(videos).toEqual([])
})

for (const [width, height] of [[1366, 768], [1440, 900], [1920, 1080]] as const) {
  test(`login: at ${width} × ${height} the page never scrolls, with the trial accounts closed or open`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/dang-nhap')
    await expect(page.getByRole('heading', { level: 1, name: 'Đăng nhập' })).toBeVisible()
    expect(await overflow(page)).toEqual({ x: 0, y: 0 })

    await page.getByRole('button', { name: 'Tài khoản dùng thử' }).click()
    await expect(page.getByRole('main').getByRole('group')).toHaveCount(3)
    expect(await overflow(page)).toEqual({ x: 0, y: 0 })
  })
}

test('login: on a phone nothing overflows sideways', { tag: '@phone' }, async ({ page }) => {
  await page.goto('/dang-nhap')
  await page.getByRole('button', { name: 'Tài khoản dùng thử' }).click()
  expect((await overflow(page)).x).toBe(0)
})
