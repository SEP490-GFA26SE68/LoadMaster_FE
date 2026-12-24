import type { Page } from '@playwright/test'
import type { Vector3Tuple } from 'three'
import type { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { attachJson, expect, PLANNER_ROUTE, test } from './fixtures'
import { enterEdit, proxyPoint, R3F_DEPS, selectPlacement, waitDemandIdle, waitIdle, type R3FModule } from './viewer-helpers'

/**
 * Kiện thả vào chỗ không đặt được: trượt về đúng chỗ cũ, các kiện vướng loé viền đỏ một nhịp rồi tắt. Đo bằng chính khung 3D ở từng khung
 * hình trình duyệt, không theo đồng hồ: máy chậm chỉ kịp vẽ hai ba khung thì kiện vẫn phải đi về, không đi ra.
 */
const ROUTE = `${PLANNER_ROUTE}?debug&packages=132&quality=low`
const PACKAGE = 'BENCH-00132-01'
/** Mỗi hộp 12 cạnh. */
const BOX_EDGES = 12

/** Một khung hình sau khi thả: kiện còn cách chỗ cũ bao xa (đơn vị của cảnh), số cạnh và độ đậm của viền đỏ **mắt thấy được** (0: không thấy). */
type Sample = { away: number; edges: number; opacity: number }

async function open(page: Page) {
  await waitIdle(page)
  await enterEdit(page)
  await selectPlacement(page, PACKAGE)
  await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-editor-status]')?.dataset.dragging === 'false')
  await waitDemandIdle(page, 500)
}

/** Kéo kiện đi `delta` (cm) rồi thả; trả mọi khung hình từ lúc thả tới lúc khung 3D nghỉ hẳn. */
async function dropAt(page: Page, delta: Vector3Tuple): Promise<Sample[]> {
  const start = await proxyPoint(page), end = await proxyPoint(page, delta)
  await page.evaluate(async (url) => {
    const { _roots } = (await import(url)) as R3FModule
    const { scene } = _roots.get(document.querySelector('canvas:not(.maplibregl-canvas)')!)!.store.getState()
    const home = scene.getObjectByName('editor-proxy')!.position.clone()
    const samples: Sample[] = []
    let dragged = false
    const look = () => {
      const dragging = document.querySelector<HTMLElement>('[data-editor-status]')?.dataset.dragging === 'true'
      const proxy = scene.getObjectByName('editor-proxy'), flash = scene.getObjectByName('reject-flash') as LineSegments2 | undefined
      dragged ||= dragging
      if (dragged && !dragging && proxy) {
        // Độ đậm đọc ở vật liệu, thứ bộ vẽ dùng: vật thể "đang hiện" mà vật liệu trong suốt hẳn thì không ai thấy gì
        const opacity = flash?.visible && flash.material.visible ? flash.material.opacity : 0
        samples.push({ away: proxy.position.distanceTo(home), edges: opacity > 0 ? flash!.geometry.attributes.instanceStart!.count : 0, opacity })
      }
      if ((window as unknown as { dropSamples?: Sample[] }).dropSamples === samples) requestAnimationFrame(look)
    }
    Object.assign(window, { dropSamples: samples })
    requestAnimationFrame(look)
  }, R3F_DEPS)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-editor-status]')?.dataset.dragging === 'true')
  await page.mouse.move(end.x, end.y, { steps: 8 })
  await page.mouse.up()
  await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-editor-status]')?.dataset.dragging === 'false')
  await waitDemandIdle(page)
  return page.evaluate(() => {
    const holder = window as unknown as { dropSamples?: Sample[] }, samples = holder.dropSamples!
    holder.dropSamples = undefined
    return samples
  })
}

/** Viền đỏ có hiện, bao trọn từng kiện vướng, và tắt hẳn khi khung nghỉ. */
function expectOneFlash(samples: readonly Sample[]) {
  const drawn = samples.filter((sample) => sample.edges > 0)
  expect(drawn.length, 'the packages in the way are outlined').toBeGreaterThan(0)
  expect(Math.max(...drawn.map((sample) => sample.opacity)), 'the outline gets bright enough to notice').toBeGreaterThan(0.9)
  expect(new Set(drawn.map((sample) => sample.edges)).size, 'the outline does not change while it shows').toBe(1)
  expect(drawn[0]!.edges % BOX_EDGES).toBe(0)
  expect(samples.at(-1)!.edges, 'the outline is gone once the scene rests').toBe(0)
}

test('a package dropped on another one slides back and the one in the way flashes once', async ({ page, login }, testInfo) => {
  test.setTimeout(150_000)
  await login(ROUTE)
  await open(page)

  const overlap = await dropAt(page, [-30, 0, 0])
  await attachJson(testInfo, 'drop-on-neighbour', overlap)
  expect(overlap[0]!.away, 'it leaves from where it was dropped').toBeGreaterThan(0)
  expect(overlap.every((sample, i) => i === 0 || sample.away <= overlap[i - 1]!.away), 'it only ever moves towards its place').toBe(true)
  expect(overlap.at(-1)!.away).toBe(0)
  expectOneFlash(overlap)

  // Ra ngoài thùng thì không kiện nào vướng: vẫn trượt về, không loé kiện nào
  const outside = await dropAt(page, [0, 0, 300])
  await attachJson(testInfo, 'drop-outside', outside)
  expect(outside[0]!.away).toBeGreaterThan(0)
  expect(outside.at(-1)!.away).toBe(0)
  expect(outside.every((sample) => sample.edges === 0)).toBe(true)
})

test('reduced motion puts the package straight back and still outlines the one in the way', async ({ page, login }, testInfo) => {
  test.setTimeout(150_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await login(ROUTE)
  await open(page)

  const samples = await dropAt(page, [-30, 0, 0])
  await attachJson(testInfo, 'drop-reduced-motion', samples)
  expect(samples.every((sample) => sample.away === 0), 'no frame shows it on the way').toBe(true)
  expectOneFlash(samples)
})
