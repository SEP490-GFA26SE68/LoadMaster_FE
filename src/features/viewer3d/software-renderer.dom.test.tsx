import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/**
 * Phép thử WebGL của trang: một ngữ cảnh `webgl2` — loại duy nhất three còn dùng — trả lời cả hai câu hỏi (vẽ được không, vẽ bằng bộ
 * xử lý không) rồi trả lại ngay. jsdom không có WebGL nên test dựng lớp và `getContext` giả trước khi nạp module (kết quả giữ theo module).
 */
beforeEach(() => { vi.resetModules() })
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const loseContext = vi.fn()
/** Trình duyệt giả: `webgl2` trả ngữ cảnh mang tên bộ vẽ này, `null` là không cho tạo; loại khác luôn có. */
function browserWith(renderer: string | null) {
  vi.stubGlobal('WebGLRenderingContext', class {})
  loseContext.mockClear()
  const context = {
    RENDERER: 1,
    getParameter: () => renderer,
    getExtension: (name: string) => (name === 'WEBGL_lose_context' ? { loseContext } : { UNMASKED_RENDERER_WEBGL: 2 }),
  }
  return vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    ((kind: string) => (kind === 'webgl2' && renderer === null ? null : context)) as unknown as HTMLCanvasElement['getContext'],
  )
}

test('một ngữ cảnh cho cả hai câu hỏi, dùng xong trả lại', async () => {
  const getContext = browserWith('ANGLE (NVIDIA GeForce RTX 3060)')
  const { canCreateWebGL, usesSoftwareRenderer } = await import('./software-renderer')
  expect(canCreateWebGL()).toBe(true)
  expect(usesSoftwareRenderer()).toBe(false)
  expect(canCreateWebGL()).toBe(true)
  expect(getContext).toHaveBeenCalledTimes(1)
  expect(loseContext).toHaveBeenCalledTimes(1)
})

test('máy vẽ bằng bộ xử lý vẫn là vẽ được', async () => {
  browserWith('ANGLE (Google, SwiftShader Device)')
  const { canCreateWebGL, usesSoftwareRenderer } = await import('./software-renderer')
  expect(usesSoftwareRenderer()).toBe(true)
  expect(canCreateWebGL()).toBe(true)
})

test('không có `webgl2` (trình duyệt chặn, máy cũ chỉ có WebGL 1) hay không có WebGL (jsdom): không vẽ được', async () => {
  browserWith(null)
  const blocked = await import('./software-renderer')
  expect(blocked.canCreateWebGL()).toBe(false)
  expect(blocked.usesSoftwareRenderer()).toBe(false)
  vi.unstubAllGlobals()
  vi.resetModules()
  const none = await import('./software-renderer')
  expect(none.canCreateWebGL()).toBe(false)
  expect(none.usesSoftwareRenderer()).toBe(false)
})
