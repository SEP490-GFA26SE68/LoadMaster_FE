import type { Page } from '@playwright/test'
import { expect, PLANNER_ROUTE, test } from './fixtures'

/**
 * Mở Planner là tự phát lượt xếp từ bước 1 (người xem không chọn giảm chuyển động); chọn giảm chuyển động thì đứng ở trọn phương án
 * và không phát. Fixture benchmark (`?debug&packages=N`) không tự phát để phép đo lặp lại được.
 */
const slider = (page: Page) => page.getByRole('slider', { name: 'Bước xếp', exact: true })

test('opening the Planner plays the loading pass from the first step', async ({ page, login, browserErrors }) => {
  await login(`${PLANNER_ROUTE}?debug`)
  const pause = page.getByRole('button', { name: 'Tạm dừng', exact: true })
  await expect(pause).toHaveAttribute('aria-pressed', 'true')
  const first = Number(await slider(page).inputValue())
  const total = Number(await slider(page).getAttribute('max'))
  expect(first).toBeLessThan(total)
  // Bước tự tiến theo thời gian thật × hệ số, không cần bấm gì
  await expect.poll(async () => Number(await slider(page).inputValue()), { timeout: 20_000 }).toBeGreaterThan(first)
  await pause.click()
  await expect(page.getByRole('button', { name: 'Phát', exact: true })).toHaveAttribute('aria-pressed', 'false')
  expect(browserErrors).toStrictEqual([])
})

test('the benchmark fixture opens on the whole plan without playing', async ({ page, login }) => {
  await login(`${PLANNER_ROUTE}?debug&packages=132&quality=low`)
  await expect(page.getByRole('button', { name: 'Phát', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await expect(slider(page)).toHaveValue(String(await slider(page).getAttribute('max')))
})

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('opens on the whole plan and does not play', async ({ page, login }) => {
    await login(`${PLANNER_ROUTE}?debug`)
    await expect(page.getByRole('button', { name: 'Phát', exact: true })).toHaveAttribute('aria-pressed', 'false')
    await expect(slider(page)).toHaveValue(String(await slider(page).getAttribute('max')))
  })
})
