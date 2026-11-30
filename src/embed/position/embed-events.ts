/**
 * Sự kiện bản nhúng gửi về app mobile qua `window.ReactNativeWebView.postMessage` (chuỗi JSON):
 * - `ready`: script đã chạy, `window.__lmEmbed` nhận lệnh được.
 * - `shown`: khung 3D đã vẽ cho nguồn của lệnh (một lần mỗi nguồn) — app chỉ bỏ sơ đồ 2D khi nhận được sự kiện này.
 * - `select`: người xem chọn kiện ở chế độ `preview` — mã chỗ xếp của máy chủ (nguồn kho mẫu: mã kiện scene), `null` là bỏ chọn.
 * - `unavailable`: không vẽ được — máy không có WebGL, ngữ cảnh WebGL mất, nguồn không đủ để vẽ đúng (`scene`) hay khung 3D lỗi (`error`).
 */
export type EmbedEvent =
  | { readonly kind: 'ready' }
  | { readonly kind: 'shown' }
  | { readonly kind: 'select'; readonly id: string | null }
  | { readonly kind: 'unavailable'; readonly reason: 'webgl' | 'context-lost' | 'scene' | 'error' }

declare global {
  interface Window {
    /** Cầu nối của `react-native-webview`; vắng khi trang mở ngoài app (trình duyệt, test). */
    ReactNativeWebView?: { postMessage: (message: string) => void }
    /** App gọi hàm này để gửi lệnh (`EmbedCommand`) cho bản nhúng. */
    __lmEmbed?: (command: unknown) => void
  }
}

/** Ngoài app (không có cầu nối) thì không làm gì. */
export function postEmbedEvent(event: EmbedEvent): void {
  window.ReactNativeWebView?.postMessage(JSON.stringify(event))
}

/**
 * Máy tạo được ngữ cảnh WebGL 2 không (three bản đang khoá chỉ vẽ bằng WebGL 2): có lớp WebGL chưa chắc tạo được ngữ cảnh (GPU bị chặn,
 * hết ngữ cảnh), nên thử tạo một ngữ cảnh nhỏ rồi trả lại ngay. jsdom không có lớp WebGL.
 */
export function webglAvailable(): boolean {
  if (typeof WebGL2RenderingContext === 'undefined') return false
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}
