import type { Page } from '@playwright/test'
import { attachJson, expect, PLANNER_ROUTE, test } from './fixtures'
import { restDpr, type QualityTier } from './viewer-dpr'
import { drawnFrames, emulateSlowMachine, metrics, waitDemandIdle, waitIdle, type ViewerMetrics } from './viewer-helpers'

type SampleRecorder = { __viewerSamples?: ViewerMetrics[] }
/** Tuỳ chọn khi đo tay (`VIEWER_INITIAL_QUALITY=low`), mặc định balanced như bản `.mjs`. */
const INITIAL_TIER = (process.env.VIEWER_INITIAL_QUALITY ?? 'balanced') as QualityTier

// Renderer mặc định: không ép SwiftShader, quan sát đúng thứ Chromium cung cấp; DPR thiết bị 2.
test.use({ deviceScaleFactor: 2, launchOptions: { args: [] } })

/**
 * Ghi lại mọi mẫu overlay công bố kể từ lúc gọi. Đọc overlay từng lúc từ Node thì hụt mẫu: trên máy chậm lệnh đọc chỉ chen vào
 * được khi scene đã đứng yên, đúng lúc overlay đã báo nghỉ và bỏ trống FPS.
 */
async function recordPublishedSamples(page: Page) {
  await page.locator('[data-viewer-performance]').evaluate((overlay) => {
    const samples: ViewerMetrics[] = []
    Object.assign(window, { __viewerSamples: samples } satisfies SampleRecorder)
    new MutationObserver(() => samples.push({ ...(overlay as HTMLElement).dataset } as ViewerMetrics)).observe(overlay, { attributes: true })
  })
}

/** Đủ cho vài mẫu 500 ms của overlay ở máy thường. */
const DRAG_BUDGET_MS = 20_000

/** Chờ overlay công bố đúng DPR lúc nghỉ của bậc (low chạy ở 0,5 nhưng vẽ lại một khung nét khi cảnh dừng). */
async function expectRestDpr(page: Page, tier: QualityTier) {
  const expected = await restDpr(page, tier)
  await expect.poll(async () => Number((await metrics(page)).dpr), { message: `rest DPR of ${tier}` }).toBeCloseTo(expected, 3)
}

const publishedSamples = (page: Page) => page.evaluate(() => (window as SampleRecorder).__viewerSamples ?? [])

test('demand rendering publishes FPS while moving, idles afterwards and switches DPR per tier', async ({ page, login, browserErrors }, testInfo) => {
  const report: { initialTier: QualityTier; samples: ViewerMetrics[]; tiers: ViewerMetrics[]; environment?: unknown } = {
    initialTier: INITIAL_TIER, samples: [], tiers: [],
  }
  await login(`${PLANNER_ROUTE}?debug&packages=1000&quality=${INITIAL_TIER}`, 'dispatcher')
  await emulateSlowMachine(page, testInfo)
  // Scene phải yên hẳn trước khi ghi mẫu: FPS ghi được sau đây chỉ có thể đến từ lần kéo camera, không phải từ animation lúc mở màn
  await waitDemandIdle(page)
  await waitIdle(page)
  await expectRestDpr(page, INITIAL_TIER)
  report.environment = await page.locator('canvas:not(.maplibregl-canvas)').evaluate((canvas) => {
    const gl = (canvas as HTMLCanvasElement).getContext('webgl2')
    const extension = gl?.getExtension('WEBGL_debug_renderer_info')
    return {
      userAgent: navigator.userAgent,
      devicePixelRatio: window.devicePixelRatio,
      renderer: gl && extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) as string : 'unavailable',
    }
  })
  const bounds = await page.locator('canvas:not(.maplibregl-canvas)').boundingBox()
  expect(bounds).toBeTruthy()
  const cx = bounds!.x + bounds!.width / 2
  const cy = bounds!.y + bounds!.height / 2
  await recordPublishedSamples(page)
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  // Mỗi bước chờ một khung hình: máy vẽ 0,3 FPS thì đủ 24 bước mất ba phút. Quá hạn mà đã có mẫu FPS thì thôi kéo
  const dragDeadline = Date.now() + DRAG_BUDGET_MS
  for (let index = 0; index < 24; index++) {
    if (Date.now() > dragDeadline && (await publishedSamples(page)).some((sample) => Number(sample.fps) > 0)) break
    await page.mouse.move(cx + Math.sin(index / 5) * 120, cy + Math.cos(index / 5) * 60, { steps: 2 })
    await page.waitForTimeout(90)
  }
  await page.mouse.up()
  // Nhả chuột rồi camera còn trượt thêm: chờ demand loop dừng thật (đọc thẳng R3F) rồi mới đọc mẫu và kiểm nghỉ
  await waitDemandIdle(page)
  report.samples = await publishedSamples(page)
  expect(report.samples.some((sample) => Number(sample.fps) > 0 && Number(sample.frameTimeMs) > 0), 'active camera must publish FPS and frame time').toBeTruthy()
  await waitIdle(page)
  const settledFrames = await drawnFrames(page)
  await page.waitForTimeout(1200)
  expect(await drawnFrames(page), 'camera must settle back to demand idle').toBe(settledFrames)

  for (const tier of ['low', 'high', 'balanced'] as const) {
    await page.evaluate((quality) => {
      const url = new URL(location.href)
      url.searchParams.set('quality', quality)
      history.pushState({}, '', url)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }, tier)
    await page.waitForFunction((quality) => document.querySelector('[data-viewer-performance]')?.getAttribute('data-quality-tier') === quality, tier)
    await waitDemandIdle(page)
    // Khung nét của tier low đến sau lần báo nghỉ đầu tiên: chờ overlay công bố đúng DPR lúc nghỉ
    await expectRestDpr(page, tier)
    await waitIdle(page)
    const sample = await metrics(page)
    expect(sample.placementCount).toBe('1000')
    expect(Number(sample.drawCalls)).toBeLessThan(100)
    report.tiers.push(sample)
  }
  await attachJson(testInfo, `demand-quality-${INITIAL_TIER}`, { ...report, idleExtraFrames: 0 })
  expect(browserErrors).toStrictEqual([])
})
