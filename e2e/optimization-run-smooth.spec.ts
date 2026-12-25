import { expect, test, type Browser, type Page } from '@playwright/test'
import { bestLayout, openRunScreen, simulatedJob } from './optimization-run-fixture'

/**
 * Hộp chạy tối ưu phải nhẹ với phần đồ hoạ của trình duyệt: ở máy có card, hàng trăm kiện rơi cùng lúc mà mỗi kiện một lớp thì khung đó dài
 * gấp mấy lần. Máy chủ giả ở `optimization-run-fixture.ts`.
 */

const CARD = 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)'
const SOFTWARE = 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))'

/** Số lớp đồ hoạ nhiều nhất của trang từ lúc gọi tới lúc đọc. Kiện rơi chưa tới nửa giây nên phải nghe từng lần trình duyệt báo. */
async function countLayers(page: Page): Promise<{ reset: () => void; most: () => number }> {
  const cdp = await page.context().newCDPSession(page)
  let most = 0
  cdp.on('LayerTree.layerTreeDidChange', ({ layers }) => { most = Math.max(most, layers?.length ?? 0) })
  await cdp.send('LayerTree.enable')
  return { reset: () => { most = 0 }, most: () => most }
}

/** Số phần tử phải tính lại kiểu ở lần nhiều nhất trong lúc `change` chạy. */
async function mostRestyled(browser: Browser, change: () => Promise<void>): Promise<number> {
  await browser.startTracing(undefined, { categories: ['devtools.timeline'] })
  await change()
  const { traceEvents } = JSON.parse((await browser.stopTracing()).toString('utf8')) as { traceEvents: { name: string; args: { elementCount?: number } }[] }
  return Math.max(0, ...traceEvents.filter(({ name }) => name === 'UpdateLayoutTree').map(({ args }) => args.elementCount ?? 0))
}

/** Tên card đồ hoạ mà trang đọc được, thay cho card của máy đang chạy test. */
async function pretendCard(page: Page, name: string) {
  await page.addInitScript((renderer) => {
    const read = WebGL2RenderingContext.prototype.getParameter
    const UNMASKED_RENDERER = 0x9246
    WebGL2RenderingContext.prototype.getParameter = function (this: WebGL2RenderingContext, key: number) {
      return key === UNMASKED_RENDERER ? renderer : (read.call(this, key) as unknown)
    }
  }, name)
}

for (const { machine, card, spin, sweep, fade, bar, cargo, glass } of [
  { machine: 'có card đồ hoạ', card: CARD, spin: 'linear', sweep: 'linear', fade: 'cubic-bezier(0.05, 0.7, 0.1, 1)', bar: '0.5s', cargo: 'contents', glass: 'blur(16px)' },
  { machine: 'không có card đồ hoạ', card: SOFTWARE, spin: 'steps(8)', sweep: 'steps(14)', fade: 'steps(4)', bar: '0s', cargo: 'auto', glass: 'none' },
]) {
  test(`máy ${machine}: hộp chuyển động ${spin === 'linear' ? 'liền' : 'từng nấc'}, kính của màn phía dưới ${glass === 'none' ? 'tắt' : 'giữ nguyên'}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await pretendCard(page, card)
    let ms = 14_000
    await openRunScreen(page, () => simulatedJob(ms))
    // Màn hỏi card lúc nghỉ, trước khi người dùng bấm chạy
    await page.waitForTimeout(1_000)
    await page.getByRole('button', { name: 'Chạy tối ưu xếp hàng mới' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.locator('[data-server-step] .animate-spin')).toHaveCSS('animation-timing-function', spin)
    await expect(dialog.locator('[data-run-search-bar]')).toHaveCSS('transition-duration', bar)
    // Gộp hàng rơi vào một lớp chỉ lợi cho card: bộ xử lý phải tô lại cả lớp ở từng nấc
    await expect(dialog.locator('.run-one-layer')).toHaveCSS('will-change', cargo)
    // Hộp cắt theo góc bo, hay kính nằm dưới nó, thì mỗi nấc phải vẽ lại cả hộp: chân hộp tự bo góc, kính tắt khi bộ xử lý phải vẽ
    await expect(dialog).toHaveCSS('overflow-y', 'visible')
    const corner = await dialog.evaluate((node) => getComputedStyle(node).borderBottomLeftRadius)
    await expect(dialog.locator('> div').last()).toHaveCSS('border-bottom-left-radius', corner)
    await expect(page.locator('a[aria-label^="Quay lại"]')).toHaveCSS('backdrop-filter', glass)
    ms = 16_000
    await expect(dialog.locator('[data-run-sweep]')).toHaveCSS('animation-timing-function', sweep)
    await expect(dialog.locator('[data-run-trace] path')).toHaveCSS('animation-timing-function', fade)
  })
}

test('máy không có card đồ hoạ: hộp đổi thì chỉ phần đổi tính lại kiểu, không phải cả màn phía dưới', async ({ browser, page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await pretendCard(page, SOFTWARE)
  let ms = 14_000
  await openRunScreen(page, () => simulatedJob(ms))
  await page.waitForTimeout(1_000)
  await page.getByRole('button', { name: 'Chạy tối ưu xếp hàng mới' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('[data-run-search-bar]')).toBeVisible()
  await page.waitForTimeout(1_500)
  const most = await mostRestyled(browser, async () => {
    ms = 16_000
    await expect(dialog.locator('[data-run-trace] path')).toBeAttached()
    await page.waitForTimeout(1_000)
  })
  const all = await page.locator('*').count()
  expect(most, `${most} trên ${all} phần tử`).toBeLessThan(all / 3)
})

test('kiện thật, khối mẫu và ba thẻ cảnh kết rơi vào chỗ trong một lớp đồ hoạ, không phải mỗi kiện một lớp', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await pretendCard(page, CARD)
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
