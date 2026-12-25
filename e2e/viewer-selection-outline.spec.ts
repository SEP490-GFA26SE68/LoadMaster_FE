import type { Object3D } from 'three'
import type { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { expect, test } from './fixtures'
import { R3F_DEPS, waitDemandIdle, waitSceneOpen, type R3FModule } from './viewer-helpers'

/**
 * Viền của kiện đang chọn hiện dần rồi đứng ở **đủ đậm**. Độ đậm phải nằm ở vật liệu: chỉ ghi lên vật thể thì mắt không thấy gì đổi và
 * viền đứng mãi ở mức mờ của lần vẽ đầu.
 */
test('the outline of the selected package settles at full strength', async ({ page, login }) => {
  test.setTimeout(120_000)
  await login('/chuyen/TRIP-2026-0914/phuong-an?debug&packages=132&quality=low')
  await waitSceneOpen(page)
  const outlines = () => page.evaluate(async (url) => {
    const { _roots } = (await import(url)) as R3FModule
    const { scene } = _roots.get(document.querySelector('canvas:not(.maplibregl-canvas)')!)!.store.getState()
    const found: { role: string; opacity: number; depthTest: boolean }[] = []
    scene.traverse((object) => {
      if (!object.name.startsWith('feedback-')) return
      object.traverse((child: Object3D & { isLineSegments2?: boolean; material?: LineMaterial }) => {
        if (child.isLineSegments2) found.push({ role: object.name, opacity: child.material!.opacity, depthTest: child.material!.depthTest })
      })
    })
    return found
  }, R3F_DEPS)
  const box = (await page.locator('canvas:not(.maplibregl-canvas)').boundingBox())!
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5)
  await expect.poll(async () => (await outlines()).some((line) => line.role === 'feedback-selected')).toBe(true)
  await waitDemandIdle(page)
  // Nét nhìn xuyên (không so chiều sâu) cố ý mờ; nét chính thì không
  const main = (await outlines()).filter((line) => line.depthTest)
  expect(main.length).toBeGreaterThan(0)
  for (const line of main) expect(line.opacity, line.role).toBeCloseTo(1, 2)
})
