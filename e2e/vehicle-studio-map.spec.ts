import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'
import { DataUtils } from 'three'
import { studioSignature } from '../src/features/viewer3d/scene/vehicle-environment'
import { decodeStudioMap, encodeStudioMap, STUDIO_MAP } from '../src/features/viewer3d/scene/vehicle-environment-map'
import { rootTokens } from '../src/test/css-tokens'

/**
 * Ảnh phản chiếu của xe là tệp làm sẵn, chụp từ studio trong code. Đổi studio hay token màu của nó thì chụp lại:
 * `STUDIO_MAP_WRITE=1 pnpm test:e2e e2e/vehicle-studio-map.spec.ts`. Không có biến đó thì spec so tệp với bản chụp mới.
 */
const FILE = 'src/assets/studio/vehicle-studio.bin'

async function captureFresh(page: Page): Promise<Uint16Array> {
  const { width, height, base64 } = await page.evaluate(async (path) => {
    const { captureStudio } = (await import(/* @vite-ignore */ path)) as typeof import('../src/features/viewer3d/scene/studio-capture')
    const shot = captureStudio()
    const bytes = new Uint8Array(shot.texels.buffer)
    let text = ''
    for (let at = 0; at < bytes.length; at += 8192) text += String.fromCharCode(...bytes.subarray(at, at + 8192))
    return { width: shot.width, height: shot.height, base64: btoa(text) }
  }, '/src/features/viewer3d/scene/studio-capture.ts')
  expect({ width, height }).toEqual(STUDIO_MAP)
  return new Uint16Array(new Uint8Array(Buffer.from(base64, 'base64')).buffer)
}

/** Chênh lệch lớn nhất và trung bình giữa hai ảnh, tính theo cường độ sáng. */
function difference(a: Uint16Array, b: Uint16Array) {
  let worst = 0
  let sum = 0
  a.forEach((value, index) => {
    const gap = Math.abs(DataUtils.fromHalfFloat(value) - DataUtils.fromHalfFloat(b[index]!))
    worst = Math.max(worst, gap)
    sum += gap
  })
  return { worst, mean: sum / a.length }
}

test('the baked reflection of the vehicle is what the studio gives today', async ({ page }) => {
  const tokens = rootTokens(readFileSync('src/index.css', 'utf8'))
  const signature = studioSignature((token) => tokens.get(token) ?? '')
  await page.goto('/dang-nhap')
  const fresh = await captureFresh(page)
  if (process.env.STUDIO_MAP_WRITE) writeFileSync(FILE, gzipSync(encodeStudioMap({ signature, texels: fresh }), { level: 9 }))

  const baked = decodeStudioMap(gunzipSync(readFileSync(FILE)))
  expect(baked.signature).toBe(signature)
  const gap = difference(baked.texels, fresh)
  test.info().annotations.push({ type: 'difference', description: JSON.stringify(gap) })
  expect(gap.mean).toBeLessThan(0.002)
  expect(gap.worst).toBeLessThan(0.05)
})
