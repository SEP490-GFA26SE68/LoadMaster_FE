/** Tên bộ vẽ của máy không có card đồ hoạ (hay trình duyệt tắt tăng tốc phần cứng): mọi điểm ảnh do bộ xử lý tính. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render|software/i

export const isSoftwareRenderer = (name: string) => SOFTWARE.test(name)

let cached: { available: boolean; software: boolean } | null = null

/** Hỏi WebGL một lần mỗi trang, bằng một ngữ cảnh `webgl2` (loại duy nhất three còn dùng) trả lại ngay. */
function probeWebGL() {
  if (cached) return cached
  cached = { available: false, software: false }
  if (typeof document === 'undefined' || typeof WebGLRenderingContext === 'undefined') return cached
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (gl) {
      cached.available = true
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      cached.software = isSoftwareRenderer(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  } catch { /* trình duyệt chặn đọc tên: giữ tier theo số nhân */ }
  return cached
}

/** Khung 3D vẽ bằng bộ xử lý (không có card đồ hoạ). Không có WebGL hay không cho đọc tên thì coi như không. */
export const usesSoftwareRenderer = (): boolean => probeWebGL().software

/** Trình duyệt tạo được ngữ cảnh WebGL cho khung 3D. */
export const canCreateWebGL = (): boolean => probeWebGL().available
