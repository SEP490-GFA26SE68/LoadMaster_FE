import type { Page } from '@playwright/test'
import { expect, PLANNER_ROUTE, test } from './fixtures'
import { drawnFrames, visibleCargo, waitDemandIdle, waitSceneOpen } from './viewer-helpers'

/**
 * Mở Planner là thấy thùng xe đã xếp đủ hàng, đứng yên: không tự phát, không kiện nào bay vào, khung 3D nghỉ. Bấm Phát thì lượt xếp
 * chạy lại từ bước 1.
 */
const slider = (page: Page) => page.getByRole('slider', { name: 'Bước xếp', exact: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const stepOf = async (page: Page) => Number(await slider(page).inputValue())

test('opening the Planner shows the whole plan at rest; Play runs the loading pass from step 1', async ({ page, login, browserErrors }) => {
  await login(`${PLANNER_ROUTE}?debug`)
  await waitSceneOpen(page)
  await expect(button(page, 'Phát')).toHaveAttribute('aria-pressed', 'false')
  const total = Number(await slider(page).getAttribute('max'))
  expect(total).toBe(132)
  await expect(slider(page)).toHaveValue(String(total))
  await waitDemandIdle(page)
  expect((await visibleCargo(page))['cargo-opaque'], 'every package is in the truck').toBe(total)
  // Nhịp phát mặc định khoảng một giây mỗi bước: ba giây không đổi bước, không vẽ thêm khung nào
  const drawn = await drawnFrames(page)
  await page.waitForTimeout(3_000)
  expect(await drawnFrames(page) - drawn, 'frames drawn while nothing happens').toBe(0)
  await expect(slider(page)).toHaveValue(String(total))

  await button(page, 'Phát').click()
  await expect(button(page, 'Tạm dừng')).toHaveAttribute('aria-pressed', 'true')
  expect(await stepOf(page)).toBeLessThan(total / 2)
  await expect.poll(() => stepOf(page), { timeout: 20_000 }).toBeGreaterThan(2)
  await button(page, 'Tạm dừng').click()
  expect(browserErrors).toStrictEqual([])
})

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('opens on the whole plan and does not play', async ({ page, login }) => {
    await login(`${PLANNER_ROUTE}?debug`)
    await expect(button(page, 'Phát')).toHaveAttribute('aria-pressed', 'false')
    await expect(slider(page)).toHaveValue(String(await slider(page).getAttribute('max')))
  })
})
