/** Tên bộ vẽ của máy không có card đồ hoạ (hay trình duyệt tắt tăng tốc phần cứng): mọi điểm ảnh do bộ xử lý tính. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|basic render|software/i

export const isSoftwareRenderer = (name: string) => SOFTWARE.test(name)

/**
 * Tên card tích hợp (dùng chung bộ nhớ với bộ xử lý): tô điểm ảnh chậm hơn card rời nhiều lần, dù máy đủ nhân và đủ bộ nhớ. Vega chỉ
 * là card tích hợp ở số nhỏ (3 → 11), Vega 56 và 64 là card rời. Tên lạ hay bị trình duyệt giấu thì không khớp gì.
 */
const INTEGRATED = /Intel(?:\(R\))? U?HD|Iris|Radeon(?:\(TM\))? Graphics|Vega (?:[3-9]|1[01])\b|Mali|Adreno/i

export const isIntegratedRenderer = (name: string) => INTEGRATED.test(name)

/** Cùng loại card mà khung 3D xin (`GL_OPTIONS`): máy có hai card thì tên đọc được phải là tên của card sẽ vẽ. */
const PROBE: WebGLContextAttributes = { powerPreference: 'high-performance' }

let cached: { available: boolean; software: boolean; integrated: boolean } | null = null

/** Hỏi WebGL một lần mỗi trang, bằng một ngữ cảnh `webgl2` (loại duy nhất three còn dùng) trả lại ngay. */
function probeWebGL() {
  if (cached) return cached
  cached = { available: false, software: false, integrated: false }
  if (typeof document === 'undefined' || typeof WebGLRenderingContext === 'undefined') return cached
  try {
    const gl = document.createElement('canvas').getContext('webgl2', PROBE)
    if (gl) {
      cached.available = true
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
      cached.software = isSoftwareRenderer(name)
      cached.integrated = isIntegratedRenderer(name)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  } catch { /* trình duyệt chặn đọc tên: giữ tier theo số nhân */ }
  return cached
}

/** Khung 3D vẽ bằng bộ xử lý (không có card đồ hoạ). Không có WebGL hay không cho đọc tên thì coi như không. */
export const usesSoftwareRenderer = (): boolean => probeWebGL().software

/** Khung 3D vẽ bằng card tích hợp. Không có WebGL, tên lạ hay không cho đọc tên thì coi như không. */
export const usesIntegratedGpu = (): boolean => probeWebGL().integrated

/** Trình duyệt tạo được ngữ cảnh WebGL cho khung 3D. */
export const canCreateWebGL = (): boolean => probeWebGL().available
