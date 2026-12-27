import { expect, test, type Locator, type Page } from '@playwright/test'
import { bestLayout, LONG_NAMES, openRunScreen, plansOf, RUN_PATH, simulatedJob, type JobAnswer, type RunServer } from './optimization-run-fixture'

/**
 * Hộp chạy tối ưu của bản máy chủ (Đợt 9): bố cục ở bốn cỡ màn, hình thùng xe theo dữ liệu thật, cảnh kết, đóng / mở lại, mất mạng.
 * Máy chủ giả ở `optimization-run-fixture.ts`; không cần backend hay Keycloak.
 */
type Options = Parameters<typeof openRunScreen>[2] & { reduced?: boolean }

async function startRun(page: Page, job: () => JobAnswer, options: Options = {}): Promise<{ server: RunServer; dialog: Locator }> {
  await page.emulateMedia({ reducedMotion: options.reduced ? 'reduce' : 'no-preference' })
  const server = await openRunScreen(page, job, options)
  const start = page.getByRole('button', { name: /^(Chạy tối ưu xếp hàng mới|Run New Loading Optimization)$/ })
  await expect(start).toBeEnabled()
  await start.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  return { server, dialog }
}

/** Đang tìm ở giây 15 của lần chạy: có đủ số, đường kết quả, lượt tìm. */
const searching = () => simulatedJob(16_000)
const DONE = simulatedJob(60_000)

/** Bao lâu cũng vậy: hộp nằm trọn khung nhìn, không phần nào cuộn, trang không cuộn ngang. */
const layoutOf = (dialog: Locator) => dialog.evaluate((node) => {
  const frame = node.getBoundingClientRect()
  const clipped = [node, ...node.querySelectorAll('*')].filter((item) => {
    const overflow = getComputedStyle(item).overflowY
    return (overflow === 'auto' || overflow === 'scroll') && item.scrollHeight > item.clientHeight + 1
  })
  return {
    height: frame.height, inside: frame.top >= 0 && frame.bottom <= innerHeight && frame.left >= 0 && frame.right <= innerWidth,
    scrolling: clipped.length, pageOverflow: document.documentElement.scrollWidth - innerWidth,
  }
})

/** Chữ rộng hơn ô của nó hay ra ngoài hộp: hai số đè nhau, câu tràn mép. Bỏ qua chữ chỉ dành cho trình đọc màn hình (ô 1 px). */
const spillingText = (dialog: Locator) => dialog.evaluate((node) => {
  const right = node.getBoundingClientRect().right
  return [...node.querySelectorAll<HTMLElement>('*')]
    .filter((item) => item.clientWidth > 1 && (item.scrollWidth > item.clientWidth + 1 || item.getBoundingClientRect().right > right + 1))
    .map((item) => item.textContent?.trim().slice(0, 60))
})

/** Chữ có dấu tiếng Việt: bản en không còn chữ nào. */
const VIETNAMESE = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i

const PARTS = ['[data-run-elapsed]', '[data-run-best]', '[data-run-used-length]', '[data-run-caption]', '[data-run-trace]', '[data-run-search-bar]', '[data-run-inputs]']

for (const [width, height] of [[1366, 768], [1440, 900]] as const) {
  for (const language of ['vi', 'en'] as const) {
    test(`${width} × ${height} (${language}): đủ thông tin, hộp không quá 680 px và không cuộn`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      const { dialog } = await startRun(page, searching, language === 'en' ? { query: '?lang=en' } : {})
      await expect(dialog.locator('[data-run-figure="determinate"]')).toBeVisible()
      for (const part of PARTS) await expect(dialog.locator(part), part).toBeInViewport({ ratio: 0.99 })
      await expect(dialog.locator('[data-run-best]')).toContainText('150 / 150')
      await expect(dialog.locator('[data-run-used-length]')).toContainText('671 cm / 720 cm')
      await expect.poll(async () => (await layoutOf(dialog)).height).toBeLessThanOrEqual(680)
      expect(await layoutOf(dialog)).toMatchObject({ inside: true, scrolling: 0, pageOverflow: 0 })
      if (language === 'en') expect(await dialog.innerText()).not.toMatch(VIETNAMESE)
    })
  }
}

/**
 * Cả lượt chạy với tên dài như máy chủ thật: chiều cao bố cục của hộp (không tính hiệu ứng mở) mỗi lần đổi, và có phần nào phải cuộn hay
 * không. Ghi ngay trong trang theo từng khung hình vì cảnh kết chỉ dài khoảng 1,8 giây.
 */
for (const [language, count] of [['vi', 3], ['en', 2], ['vi', 1]] as const) {
  test(`tên dài, ${count} phương án (${language}): cả lượt chạy hộp không quá 680 px, không cuộn, không nhảy chiều cao`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.addInitScript(() => {
      const seen: { height: number; scrolling: boolean; at: string }[] = []
      const look = () => {
        const dialog = document.querySelector<HTMLElement>('[role=dialog]')
        const at = document.querySelector('[data-run-finale]') ? 'finale' : document.querySelector('[data-server-step][data-state=current]')?.getAttribute('data-server-step')
        if (dialog && at) {
          const now = { height: dialog.offsetHeight, scrolling: [dialog, ...dialog.children].some((part) => part.scrollHeight > part.clientHeight + 1), at }
          if (JSON.stringify(now) !== JSON.stringify(seen[seen.length - 1])) {
            seen.push(now)
            sessionStorage.setItem('e2e.heights', JSON.stringify(seen))
          }
        }
        requestAnimationFrame(look)
      }
      look()
    })
    let ms = 3_000
    const { server, dialog } = await startRun(page, () => {
      const job = simulatedJob(ms, LONG_NAMES) as { progress?: Record<string, unknown> }
      return job.progress === undefined || ms < 10_000 ? job : { ...job, progress: { ...job.progress, layoutSeq: 1 } }
    }, { names: LONG_NAMES, plans: plansOf(count), ...(language === 'en' ? { query: '?lang=en' } : {}) })
    server.layout = bestLayout(1)
    const step = (key: string) => dialog.locator(`[data-server-step="${key}"][data-state="current"]`)
    await expect(step('build')).toBeVisible()
    ms = 16_000
    await expect(step('improve')).toBeVisible()
    await expect(dialog.locator('[data-run-figure="real"]')).toBeVisible()
    ms = 25_200
    await expect(step('select')).toBeVisible()
    ms = 60_000
    await expect(page.locator(`[data-compare-page="${LONG_NAMES.jobId}"]`)).toBeVisible({ timeout: 15_000 })
    const seen = JSON.parse((await page.evaluate(() => sessionStorage.getItem('e2e.heights'))) ?? '[]') as { height: number; scrolling: boolean; at: string }[]
    expect([...new Set(seen.map(({ at }) => at))]).toEqual(expect.arrayContaining(['build', 'improve', 'select', 'finale']))
    expect(seen.filter(({ height, scrolling }) => height > 680 || scrolling)).toEqual([])
    const heights = seen.map(({ height }) => height)
    expect(Math.max(...heights) - Math.min(...heights), JSON.stringify(seen)).toBeLessThanOrEqual(1)
  })
}

test('quá giới hạn thời gian: hộp không cao thêm, câu đang hoàn tất nhìn thấy trọn', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  const { dialog } = await startRun(page, () => ({ ...simulatedJob(24_000), elapsedMs: 97_000 }))
  await expect(dialog.locator('[data-run-finishing]')).toBeInViewport({ ratio: 1 })
  await expect.poll(async () => (await layoutOf(dialog)).height).toBeLessThanOrEqual(680)
  expect(await layoutOf(dialog)).toMatchObject({ inside: true, scrolling: 0 })
})

for (const [width, height] of [[768, 1024], [390, 844]] as const) {
  for (const language of ['vi', 'en'] as const) {
    test(`${width} × ${height} (${language}): thấy bước đang chạy và số tốt nhất mà không phải cuộn`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      const { dialog } = await startRun(page, searching, language === 'en' ? { query: '?lang=en' } : {})
      await expect(dialog.locator('[data-state="current"]')).toBeInViewport({ ratio: 1 })
      await expect(dialog.locator('[data-run-best]')).toBeInViewport({ ratio: 1 })
      await expect(dialog.locator('[data-run-elapsed]')).toBeInViewport({ ratio: 1 })
      expect((await layoutOf(dialog)).pageOverflow).toBe(0)
      expect(await spillingText(dialog)).toEqual([])
      const close = dialog.getByRole('button', { name: /^(Đóng — vẫn chạy tiếp|Close — keep running)$/ })
      await close.scrollIntoViewIfNeeded()
      await expect(close).toBeInViewport({ ratio: 1 })
      if (language === 'en') expect(await dialog.innerText()).not.toMatch(VIETNAMESE)
    })
  }
}

for (const language of ['vi', 'en'] as const) {
  test(`quá giới hạn thời gian trên điện thoại (${language}): câu đang hoàn tất có hàng riêng, tiêu đề không bị ép`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const { dialog } = await startRun(page, () => ({ ...simulatedJob(24_000), elapsedMs: 97_000 }), language === 'en' ? { query: '?lang=en' } : {})
    await expect(dialog.locator('[data-run-finishing]')).toBeInViewport({ ratio: 1 })
    expect(await spillingText(dialog)).toEqual([])
    // Đo cả hai trong một khung hình: tờ trượt còn đang lên thì hai lần đo rời nhau cho hai vị trí khác nhau
    const { titleHeight, gap } = await dialog.evaluate((node) => {
      const title = node.querySelector('h2')!.getBoundingClientRect()
      return { titleHeight: title.height, gap: node.querySelector('[data-run-finishing]')!.getBoundingClientRect().top - title.bottom }
    })
    // Nhiều nhất hai dòng 26 px
    expect(titleHeight).toBeLessThanOrEqual(53)
    expect(gap).toBeGreaterThanOrEqual(0)
  })
}

test('mỗi nhịp đồng hồ không đụng tới hình thùng xe, và vùng status chỉ nói bước', async ({ page }) => {
  const at = Date.now()
  let extra = 0
  const { dialog } = await startRun(page, () => {
    const job = simulatedJob(16_000) as { progress: Record<string, unknown> }
    return { ...job, elapsedMs: 15_000 + Date.now() - at, progress: { ...job.progress, layoutsTried: 17_600 + extra } }
  })
  const status = dialog.getByRole('status')
  await expect(status).toHaveText('Đang tính toán — Tìm cách xếp tốt hơn')
  await expect(dialog.locator('[data-run-figure="determinate"]')).toBeVisible()
  // Chờ lượt dựng đầu yên rồi mới đếm
  await page.waitForTimeout(1_500)
  await dialog.evaluate((node) => {
    const counts = { figure: 0, status: 0 }
    ;(window as unknown as { __counts: typeof counts }).__counts = counts
    const watch = (selector: string, key: keyof typeof counts) => {
      new MutationObserver((list) => { counts[key] += list.length }).observe(node.querySelector(selector)!, { subtree: true, childList: true, attributes: true, characterData: true })
    }
    watch('[data-run-figure]', 'figure')
    watch('[role=status]', 'status')
  })
  const clock = await dialog.locator('[data-run-elapsed]').innerText()
  extra = 900
  await expect(dialog.locator('[data-run-live]')).toContainText('18.500')
  await expect(dialog.locator('[data-run-elapsed]')).not.toHaveText(clock)
  expect(await page.evaluate(() => (window as unknown as { __counts: object }).__counts)).toEqual({ figure: 0, status: 0 })
})

test('máy chủ chưa gửi cách xếp thật thì hình là minh hoạ và nói rõ; gửi rồi thì vẽ đúng từng kiện', async ({ page }) => {
  let layoutSeq: number | undefined
  const { server, dialog } = await startRun(page, () => {
    const job = simulatedJob(20_000) as { progress: Record<string, unknown> }
    return layoutSeq === undefined ? job : { ...job, progress: { ...job.progress, layoutSeq } }
  })
  await expect(dialog.locator('[data-run-caption]')).toHaveText('Hình minh hoạ theo số kiện đã xếp được')
  await expect(dialog.locator('[data-run-package]')).toHaveCount(0)
  expect(server.layoutReads).toBe(0)
  server.layout = bestLayout(1)
  layoutSeq = 1
  await expect(dialog.locator('[data-run-caption]')).toHaveText('Cách xếp tốt nhất tới lúc này')
  await expect(dialog.locator('[data-run-legend]')).toBeVisible()
  // Kiện dựng ở lượt nền, sau dòng chữ một nhịp
  await expect.poll(() => dialog.locator('[data-run-package]').count()).toBeGreaterThan(20)
  // Cùng số thứ tự thì không đọc lại gói
  const { reads, layoutReads } = server
  await expect.poll(() => server.reads).toBeGreaterThan(reads + 1)
  expect(server.layoutReads).toBe(layoutReads)
  expect(await dialog.locator('svg *').count()).toBeLessThanOrEqual(1_100)
})

test('xong: ba thẻ phương án, nút xem nhận con trỏ, hết cảnh thì mở So sánh của đúng lần chạy', async ({ page }) => {
  // Cảnh kết chỉ dài khoảng 1,8 giây: ghi lại ngay trong trang rồi mới kiểm, máy chậm không bỏ lỡ
  await page.addInitScript(() => {
    const seen = { cards: 0, shapes: 0, focused: '' }
    const note = (change: Partial<typeof seen>) => sessionStorage.setItem('e2e.finale', JSON.stringify(Object.assign(seen, change)))
    new MutationObserver(() => {
      const cards = document.querySelectorAll('[data-run-finale] > li').length
      if (cards > 0) note({ cards: Math.max(seen.cards, cards), shapes: Math.max(seen.shapes, document.querySelectorAll('[role=dialog] svg *').length) })
    }).observe(document, { subtree: true, childList: true })
    document.addEventListener('focusin', ({ target }) => {
      // Nút hiện và nhận con trỏ trước ba thẻ một lượt vẽ: ghi mọi lần con trỏ vào trong hộp, lần cuối là của cảnh kết
      if (target instanceof HTMLElement && target.closest('[role=dialog]')) note({ focused: target.textContent ?? '' })
    })
  })
  let done = false
  const { dialog } = await startRun(page, () => (done ? DONE : searching()))
  await expect(dialog.locator('[data-run-figure="determinate"]')).toBeVisible()
  done = true
  await expect(page.locator('[data-compare-page="JOB-1"]')).toBeVisible({ timeout: 15_000 })
  const seen = JSON.parse((await page.evaluate(() => sessionStorage.getItem('e2e.finale'))) ?? '{}') as { cards: number; shapes: number; focused: string }
  expect(seen).toMatchObject({ cards: 3, focused: 'Xem các phương án' })
  expect(seen.shapes).toBeLessThanOrEqual(1_100)
})

test('giảm chuyển động: không có cảnh kết, mở So sánh ngay', async ({ page }) => {
  await page.addInitScript(() => {
    new MutationObserver(() => { if (document.querySelector('[data-run-finale]')) sessionStorage.setItem('e2e.finale', 'co') })
      .observe(document, { subtree: true, childList: true })
  })
  let done = false
  await startRun(page, () => (done ? DONE : searching()), { reduced: true })
  done = true
  await expect(page.locator('[data-compare-page="JOB-1"]')).toBeVisible({ timeout: 15_000 })
  expect(await page.evaluate(() => sessionStorage.getItem('e2e.finale'))).toBeNull()
})

test('đóng hộp thì lần chạy vẫn tiếp tục: dải Đang chạy kèm nút mở lại; mở lại màn khi đã xong thì không tự chuyển', async ({ page }) => {
  let done = false
  const { server, dialog } = await startRun(page, () => (done ? DONE : searching()))
  await dialog.getByRole('button', { name: 'Đóng — vẫn chạy tiếp' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('[data-run-elapsed]')).toHaveText(/^00:1\d$/)
  await page.getByRole('button', { name: 'Mở lại hộp chạy' }).click()
  await expect(dialog.locator('[data-run-figure="determinate"]')).toBeVisible()
  done = true
  await page.goto(RUN_PATH)
  await expect(page.getByText('Lần chạy gần nhất đã xong.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Xem các phương án' })).toHaveAttribute('href', /lan-chay=JOB-1$/)
  await expect(dialog).toBeHidden()
  expect(server.creates).toBe(1)
})

test('mất mạng giữa chừng: nói đang thử lại, có mạng thì chạy tiếp; không tạo lần chạy thứ hai', async ({ page }) => {
  let offline = false
  const { server, dialog } = await startRun(page, () => (offline ? 'offline' : searching()))
  await expect(dialog.locator('[data-run-figure="determinate"]')).toBeVisible()
  offline = true
  await expect(dialog.getByRole('status')).toHaveText('Mất kết nối, đang thử lại. Lần chạy vẫn tiếp tục ở máy chủ.')
  await expect(dialog.locator('[data-run-best]')).toContainText('150 / 150')
  offline = false
  await expect(dialog.getByRole('status')).toHaveText('Đang tính toán — Tìm cách xếp tốt hơn', { timeout: 15_000 })
  expect(server.creates).toBe(1)
})

test('không có lời giải: hộp nói lý do, không có cảnh kết', async ({ page }) => {
  const { dialog } = await startRun(page, () => ({ jobId: 'JOB-1', status: 'NO_SOLUTION', runAlgorithm: 'EP_DBLF_GA', computationMs: 26_500 }), { plans: [] })
  await expect(dialog.getByRole('alert').or(dialog.getByRole('status')).first()).toBeVisible()
  await expect(dialog.locator('[data-run-stage]')).toHaveCount(0)
  await expect(dialog.locator('[data-run-finale]')).toHaveCount(0)
})
