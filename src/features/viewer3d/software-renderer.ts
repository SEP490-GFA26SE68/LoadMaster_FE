/** Tên bộ vẽ của máy không có card đồ hoạ (hay trình duyệt tắt tăng tốc phần cứng): mọi điểm ảnh do bộ xử lý tính. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render|software/i

export const isSoftwareRenderer = (name: string) => SOFTWARE.test(name)

let cached: boolean | null = null

/** Hỏi WebGL một lần mỗi trang: khung này có vẽ bằng bộ xử lý không. Không có WebGL hay không cho đọc tên thì coi như không. */
export function usesSoftwareRenderer(): boolean {
  if (cached !== null) return cached
  cached = false
  if (typeof document === 'undefined' || typeof WebGLRenderingContext === 'undefined') return cached
  try {
    const gl = document.createElement('canvas').getContext('webgl')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    if (gl) cached = isSoftwareRenderer(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { /* trình duyệt chặn đọc tên: giữ tier theo số nhân */ }
  return cached
}
