import { expect, test, type Page } from '@playwright/test'
import { bestLayout, openRunScreen, simulatedJob } from './optimization-run-fixture'

/**
 * Hộp chạy tối ưu phải nhẹ với phần đồ hoạ của trình duyệt: hàng trăm kiện rơi cùng lúc mà mỗi kiện một lớp thì khung đó dài gấp mấy lần.
 * Máy chủ giả ở `optimization-run-fixture.ts`.
 */

/** Số lớp đồ hoạ nhiều nhất của trang từ lúc gọi tới lúc đọc. Kiện rơi chưa tới nửa giây nên phải nghe từng lần trình duyệt báo. */
async function countLayers(page: Page): Promise<{ reset: () => void; most: () => number }> {
  const cdp = await page.context().newCDPSession(page)
  let most = 0
  cdp.on('LayerTree.layerTreeDidChange', ({ layers }) => { most = Math.max(most, layers?.length ?? 0) })
  await cdp.send('LayerTree.enable')
  return { reset: () => { most = 0 }, most: () => most }
}

test('kiện thật, khối mẫu và ba thẻ cảnh kết rơi vào chỗ trong một lớp đồ hoạ, không phải mỗi kiện một lớp', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let answer = simulatedJob(500)
  const server = await openRunScreen(page, () => answer)
  const layers = await countLayers(page)
  await page.getByRole('button', { name: 'Chạy tối ưu xếp hàng mới' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('[data-run-figure="indeterminate"]')).toBeVisible()

  layers.reset()
  answer = simulatedJob(16_000)
  await expect(dialog.locator('[data-run-fall]').first()).toBeAttached()
  await page.waitForTimeout(1_200)
  const sample = layers.most()

  layers.reset()
  const running = simulatedJob(20_000) as { progress: Record<string, unknown> }
  server.layout = bestLayout(1)
  answer = { ...running, progress: { ...running.progress, layoutSeq: 1 } }
  await expect(dialog.locator('[data-run-package]').first()).toBeAttached()
  await page.waitForTimeout(1_200)
  const real = layers.most()

  layers.reset()
  answer = simulatedJob(60_000)
  await expect(page.locator('[data-compare-page="JOB-1"]')).toBeVisible({ timeout: 15_000 })
  const finale = layers.most()

  expect(Math.max(sample, real, finale), JSON.stringify({ sample, real, finale })).toBeLessThanOrEqual(24)
})
